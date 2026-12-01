import "./bootstrap";
import { createApp } from "vue";
import Echo from "laravel-echo";
import Pusher from "pusher-js";

window.Pusher = Pusher;
window.Echo = new Echo({
    broadcaster: "pusher",
    key: "87b38bfbf726505f518b",
    cluster: "eu",
    forceTLS: true,
    logToConsole: true
});

import iziToast from "izitoast"; // https://github.com/dolce/iziToast
import "izitoast/dist/css/iziToast.min.css";

window.notifApp = createApp({
    data: () => ({
        notifications: [],
        userId: null,
        markReadURL: null
    }),
    computed: {
        oldNotifications() {
            var temp = [];
            if (this.notifications == undefined) return temp;
            this.notifications.forEach(notif => {
                if (notif.read) {
                    temp.push(notif);
                }
            });
            return temp;
        },
        newNotifications() {
            var temp = [];
            if (this.notifications == undefined)
                return temp;
            this.notifications.forEach(notif => {
                if (!notif.read) {
                    temp.push(notif);
                }
            });
            return temp;
        },
        hasUnread() {
            return this.newNotifications.length > 0;
        }
    },
    mounted() {
        //Get Passed values
        this.userId = window.userId;
        this.notifications = window.notifications;
        this.markReadURL = window.markReadURL;
        window.userId = null;
        window.notifications = null;
        window.markReadURL = null;
        //Listen to Broadcasts for New Notifications
        window.Echo.private("App.User." + this.userId).notification(notif => {
            notif.read = false;
            this.notifications.unshift(notif);
            if (this.notifications.length > 10)
            {
                this.notifications.pop();
            }
            this.toast("New Notification!", notif.text, "info");
        });
        // Vue re-renders the toggle; bind Bootstrap dropdown after mount.
        this.$nextTick(() => {
            this.bindNotificationDropdown();
        });
    },
    updated() {
        this.$nextTick(() => {
            this.bindNotificationDropdown();
        });
    },
    methods: {
        bindNotificationDropdown() {
            const toggle = document.querySelector(
                '#NotifApp [data-bs-toggle="dropdown"]'
            );
            if (toggle && window.bootstrap && window.bootstrap.Dropdown) {
                window.bootstrap.Dropdown.getOrCreateInstance(toggle);
            }
        },
        markAsRead() {
            axios.post(this.markReadURL).then(res => {
                if (res.data.success != undefined) {
                    //Done
                    window.notifApp.newNotifications.forEach(notif => {
                        notif.read = true;
                    });
                }
            });
        },
        markOneAsRead(id) {
            axios.post(this.markReadURL, {
                id: id
            }).then(res => {
                if (res.data.success != undefined) {
                    //Done
                    window.notifApp.newNotifications.forEach(notif => {
                        if (notif.id == id)
                        {
                            notif.read = true;
                            return;
                        }
                    });
                }
            });
        },
        toast(title, message, type, timeout = 5000) {
            iziToast[type]({
                title: title,
                message: message,
                timeout: timeout
            });
        }
    }
}).mount("#NotifApp");
