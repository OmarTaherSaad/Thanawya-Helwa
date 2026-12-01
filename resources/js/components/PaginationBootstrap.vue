<template>
  <nav v-if="pagination && pagination.total > 0">
    <ul class="pagination pagination-sm justify-content-center">
      <li :class="['page-item', { disabled: isOnFirstPage }]">
        <a class="page-link" href="#" @click.prevent="loadPage(1)">
          <i class="fas fa-angle-double-right"></i>
        </a>
      </li>
      <li :class="['page-item', { disabled: isOnFirstPage }]">
        <a class="page-link" href="#" @click.prevent="loadPage(current - 1)">
          <i class="fas fa-angle-right"></i>
        </a>
      </li>
      <li v-for="n in pages" :key="n" :class="['page-item', { active: n === current }]">
        <a class="page-link" href="#" @click.prevent="loadPage(n)" v-text="n"></a>
      </li>
      <li :class="['page-item', { disabled: isOnLastPage }]">
        <a class="page-link" href="#" @click.prevent="loadPage(current + 1)">
          <i class="fas fa-angle-left"></i>
        </a>
      </li>
      <li :class="['page-item', { disabled: isOnLastPage }]">
        <a class="page-link" href="#" @click.prevent="loadPage(totalPage)">
          <i class="fas fa-angle-double-left"></i>
        </a>
      </li>
    </ul>
  </nav>
</template>

<script>
const ON_EACH_SIDE = 2;

export default {
  props: { pagination: { type: Object, default: null } },
  emits: ["change-page"],
  computed: {
    totalPage() {
      return this.pagination ? this.pagination.last_page : 0;
    },
    current() {
      return this.pagination ? this.pagination.current_page : 1;
    },
    isOnFirstPage() {
      return this.current <= 1;
    },
    isOnLastPage() {
      return this.current >= this.totalPage;
    },
    pages() {
      const size = ON_EACH_SIDE * 2 + 1;
      if (this.totalPage <= size) {
        return Array.from({ length: this.totalPage }, (_, i) => i + 1);
      }
      const start = Math.min(
        Math.max(1, this.current - ON_EACH_SIDE),
        this.totalPage - size + 1
      );
      return Array.from({ length: size }, (_, i) => start + i);
    },
  },
  methods: {
    loadPage(page) {
      if (page >= 1 && page <= this.totalPage && page !== this.current) {
        this.$emit("change-page", page);
      }
    },
  },
};
</script>
