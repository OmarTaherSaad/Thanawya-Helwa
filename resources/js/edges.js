import "./bootstrap";
import { createApp } from "vue";
import PaginationBootstrap from "./components/PaginationBootstrap.vue";

const csrfToken = () => {
    const token = document.querySelector('meta[name="csrf-token"]');
    return token ? token.getAttribute("content") : "";
};

window.vueApp = createApp({
    components: { PaginationBootstrap },
    data() {
        return {
            fields: window.fields || [],
            section: "E",
            thanawyaSystem: "",
            pageOptions: [10, 20, 30, 50, 100, 300],
            perPage: 50,
            percent: "0",
            filterInput: "",
            sort: [],
            rows: [],
            pagination: null,
            tableLoading: false,
            /** Table loads only after coordination_table_fields succeeds (avoids load/race with wrong columns). */
            coordinationFieldsReady: false,
            coordinationFieldsError: null,
        };
    },
    computed: {
        paginationInfo() {
            const p = this.pagination;
            if (!p || !p.total) {
                return "لا توجد نتائج";
            }
            return "عرض " + p.from + " إلى " + p.to + " من " + p.total;
        },
        systemHintText() {
            const hints = window.coordinationStudentHints || {};
            return this.thanawyaSystem ? hints[this.thanawyaSystem] || "" : "";
        },
        percentMaxTotal() {
            const map = window.coordinationPercentMaxBySystem || {};
            const v = this.thanawyaSystem ? map[this.thanawyaSystem] : null;
            return typeof v === "number" && v > 0 ? v : null;
        },
        percentModeNote() {
            const max = this.percentMaxTotal;
            if (!max) {
                return "اختر نظام الثانوية أولًا لحساب النسبة على المجموع الصحيح.";
            }
            return (
                "النسبة تُحسب كـ (درجة الحد الأدنى ÷ " +
                max +
                ") × 100 — للمقارنة السريعة فقط وليست نسبة رسمية من التنسيق. أعمدة السنوات تعرض فقط سنوات التنسيق المسجّلة ضمن النظام الذي اخترته."
            );
        },
        sortText() {
            if (this.sort.length === 0) {
                return "";
            }
            const sort = this.sort[0];
            let text =
                "الترتيب الحالي: <strong>" +
                (sort.field === "avg"
                    ? "المتوسط"
                    : sort.field === "name"
                    ? "اسم الكلية / المعهد"
                    : sort.field) +
                "</strong> — ";
            if (sort.field === "name") {
                text +=
                    sort.direction === "desc"
                        ? "أبجديًا من ياء إلى ألف"
                        : "أبجديًا من ألف إلى ياء";
            } else {
                text +=
                    sort.direction === "desc"
                        ? "من الأعلى إلى الأقل"
                        : "من الأقل إلى الأعلى";
            }
            return text;
        },
    },
    created() {
        window.fields = null;
        this._filterTimer = null;
        this._fieldsReloadTimer = null;
        this._coordinationFieldsAbort = null;
        this._tableAbort = null;
    },
    beforeUnmount() {
        clearTimeout(this._filterTimer);
        clearTimeout(this._fieldsReloadTimer);
        if (this._coordinationFieldsAbort) {
            this._coordinationFieldsAbort.abort();
        }
        if (this._tableAbort) {
            this._tableAbort.abort();
        }
    },
    watch: {
        filterInput() {
            clearTimeout(this._filterTimer);
            this._filterTimer = setTimeout(() => {
                this.applyNormalizedSearchRefresh();
            }, 480);
        },
        section() {
            this.scheduleReloadCoordinationFields();
        },
        thanawyaSystem() {
            this.scheduleReloadCoordinationFields();
        },
        perPage() {
            this.refreshTable();
        },
    },
    methods: {
        /**
         * Debounce: section + thanawyaSystem can both update in one interaction; also avoids
         * overlapping in-flight loads that used to trip stale guards and leave the spinner forever.
         */
        scheduleReloadCoordinationFields() {
            clearTimeout(this._fieldsReloadTimer);
            this._fieldsReloadTimer = setTimeout(() => {
                this._fieldsReloadTimer = null;
                this.reloadCoordinationFieldsFromNetwork();
            }, 120);
        },

        reloadFieldsAndTable() {
            clearTimeout(this._fieldsReloadTimer);
            this._fieldsReloadTimer = null;
            return this.reloadCoordinationFieldsFromNetwork();
        },

        async reloadCoordinationFieldsFromNetwork() {
            if (!this.thanawyaSystem) {
                clearTimeout(this._fieldsReloadTimer);
                this._fieldsReloadTimer = null;
                if (this._coordinationFieldsAbort) {
                    try {
                        this._coordinationFieldsAbort.abort();
                    } catch (_) {
                        /* ignore */
                    }
                    this._coordinationFieldsAbort = null;
                }
                this.coordinationFieldsReady = false;
                this.coordinationFieldsError = null;
                this.rows = [];
                this.pagination = null;
                this.fields = [
                    {
                        title: "اسم الكلية",
                        name: "name",
                        sortField: "name",
                    },
                    {
                        title: "المتوسط",
                        name: "avg",
                        sortField: "avg",
                        callback: "edgeView",
                    },
                ];
                return;
            }

            this.coordinationFieldsReady = false;
            this.coordinationFieldsError = null;

            if (this._coordinationFieldsAbort) {
                try {
                    this._coordinationFieldsAbort.abort();
                } catch (_) {
                    /* ignore */
                }
            }
            const abortController = new AbortController();
            this._coordinationFieldsAbort = abortController;

            const url = window.coordinationTableFieldsUrl;
            if (!url) {
                this.coordinationFieldsError =
                    "تعذر تحديد عنوان تحميل أعمدة الجدول.";
                return;
            }

            try {
                const res = await fetch(url, {
                    signal: abortController.signal,
                    credentials: "same-origin",
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-Requested-With": "XMLHttpRequest",
                        ...(csrfToken()
                            ? { "X-CSRF-TOKEN": csrfToken() }
                            : {}),
                    },
                    body: JSON.stringify({
                        params: {
                            section: this.section,
                            thanawya_system: this.thanawyaSystem,
                            page: 1,
                            per_page: Number(this.perPage) || 50,
                            filter: "",
                            sort: null,
                        },
                    }),
                });

                const rawText = await res.text();

                if (!res.ok) {
                    let detail = "";
                    try {
                        const errBody = JSON.parse(rawText);
                        if (errBody && errBody.message) {
                            detail = String(errBody.message);
                        }
                    } catch (_) {
                        /* ignore */
                    }
                    this.coordinationFieldsError =
                        detail ||
                        "تعذر تحميل أعمدة الجدول (" +
                            res.status +
                            "). جرّب تحديث الصفحة.";
                    return;
                }

                let json;
                try {
                    json = JSON.parse(rawText);
                } catch (parseErr) {
                    console.error(parseErr);
                    this.coordinationFieldsError =
                        "تعذر قراءة استجابة أعمدة الجدول (JSON غير صالح). افتح أدوات المطوّر → Network → coordination-table-fields وتأكد أن الاستجابة JSON وليست صفحة HTML.";
                    return;
                }

                const fieldList = this.extractCoordinationFieldsPayload(json);
                if (!Array.isArray(fieldList) || fieldList.length === 0) {
                    this.coordinationFieldsError =
                        "استجابة غير متوقعة من الخادم لأعمدة الجدول (لا يوجد مصفوفة fields).";
                    return;
                }

                if (!this.thanawyaSystem) {
                    return;
                }

                this.fields = fieldList;
                this.coordinationFieldsReady = true;
                this.loadTable(1);
            } catch (e) {
                if (e && e.name === "AbortError") {
                    return;
                }
                console.error(e);
                this.coordinationFieldsError =
                    "حصل خطأ أثناء الاتصال بالخادم. تحقق من الشبكة ثم أعد المحاولة.";
            }
        },
        extractCoordinationFieldsPayload(json) {
            if (!json || typeof json !== "object") {
                return null;
            }
            if (Array.isArray(json.fields)) {
                return json.fields;
            }
            if (
                json.data &&
                typeof json.data === "object" &&
                Array.isArray(json.data.fields)
            ) {
                return json.data.fields;
            }
            if (Array.isArray(json.data)) {
                return json.data;
            }
            return null;
        },
        /** Fetch one page of rows (Laravel LengthAwarePaginator JSON). */
        async loadTable(page) {
            if (!this.thanawyaSystem || !this.coordinationFieldsReady) {
                return;
            }
            if (this._tableAbort) {
                this._tableAbort.abort();
            }
            const abortController = new AbortController();
            this._tableAbort = abortController;
            const sort = this.sort[0];

            this.tableLoading = true;
            document.body.classList.add("loading");
            try {
                const res = await fetch(window.coordinationEdgesUrl, {
                    signal: abortController.signal,
                    credentials: "same-origin",
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-Requested-With": "XMLHttpRequest",
                        "X-CSRF-TOKEN": csrfToken(),
                    },
                    body: JSON.stringify({
                        params: {
                            sort: sort ? sort.sortField + "|" + sort.direction : "",
                            page: page,
                            per_page: Number(this.perPage) || 50,
                            section: this.section,
                            filter: this.filterInput,
                            thanawya_system: this.thanawyaSystem,
                        },
                    }),
                });
                if (!res.ok) {
                    throw new Error("HTTP " + res.status);
                }
                const json = await res.json();
                // forPage() keeps keys, so pages after the first arrive as an object.
                this.rows = Object.values(json.data || {});
                this.pagination = json;
            } catch (e) {
                if (e && e.name === "AbortError") {
                    return;
                }
                console.error(e);
                alert("حصل عطل فني، ياريت تحاول في وقت تاني وبلغنا على صفحتنا على الفيسبوك");
            } finally {
                if (this._tableAbort === abortController) {
                    this._tableAbort = null;
                    this.tableLoading = false;
                    document.body.classList.remove("loading");
                }
            }
        },
        refreshTable() {
            this.loadTable(1);
        },
        onChangePage(page) {
            this.loadTable(page);
        },
        sortBy(field) {
            if (!field.sortField) {
                return;
            }
            const current = this.sort[0];
            const direction =
                current && current.field === field.name && current.direction === "asc"
                    ? "desc"
                    : "asc";
            this.sort = [{ field: field.name, sortField: field.sortField, direction }];
            this.refreshTable();
        },
        sortIcon(field) {
            const current = this.sort[0];
            if (!current || current.field !== field.name) {
                return "fas fa-sort";
            }
            return current.direction === "asc" ? "fas fa-chevron-up" : "fas fa-chevron-down";
        },
        cell(row, field) {
            const value = row[field.name];
            return field.callback && typeof this[field.callback] === "function"
                ? this[field.callback](value)
                : value;
        },
        normalizeFilterInput(raw) {
            return raw
                .replace(/[أإآ]/g, "ا")
                .replace("ى", "ي")
                .replace("ة", "ه")
                .replace("كليه", "");
        },
        applyNormalizedSearchRefresh() {
            const normalized = this.normalizeFilterInput(this.filterInput);
            if (normalized !== this.filterInput) {
                this.filterInput = normalized;
            }
            this.refreshTable();
        },
        refreshTableNow() {
            clearTimeout(this._filterTimer);
            this.applyNormalizedSearchRefresh();
        },
        clearSearch() {
            clearTimeout(this._filterTimer);
            this.filterInput = "";
            this.refreshTable();
        },
        edgeView(value) {
            const n = Number(value);
            if (value === null || value === "" || !Number.isFinite(n)) {
                return "غير موجود";
            }
            if (String(this.percent) !== "1") {
                return value;
            }
            const max = this.percentMaxTotal;
            if (!max || max <= 0) {
                return value;
            }
            return ((n / max) * 100).toFixed(2) + "%";
        },
    },
}).mount("#edgesApp");
