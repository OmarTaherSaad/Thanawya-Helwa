import { defineConfig } from "vite";
import laravel from "laravel-vite-plugin";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
    plugins: [
        laravel({
            input: [
                "resources/js/app.js",
                "resources/js/home.js",
                "resources/js/edges.js",
                "resources/js/forms.js",
                "resources/js/members.js",
                "resources/js/post.js",
                "resources/js/email-sender.js",
                "resources/js/notifications.js",
                "resources/js/quizzes/quiz-maker.js",
                "resources/js/quizzes/general.js",
                "resources/sass/app.scss",
                "resources/sass/home.scss",
                "resources/sass/splash-screen.scss",
                "resources/sass/forms.scss",
                "resources/sass/coordination-previous-edges.scss",
            ],
        }),
        vue(),
    ],
    resolve: {
        // Blade pages mount Vue on in-DOM templates, so the runtime compiler is needed.
        alias: { vue: "vue/dist/vue.esm-bundler.js" },
    },
    css: {
        preprocessorOptions: {
            // Bootstrap 5.3 still uses @import and global functions.
            scss: { quietDeps: true, silenceDeprecations: ["import", "global-builtin", "color-functions", "if-function"] },
        },
    },
});
