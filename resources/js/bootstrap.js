import _ from "lodash";
import jQuery from "jquery";
import * as bootstrap from "bootstrap";
import axios from "axios";

// Blade inline scripts and jQuery plugins expect these globals.
window._ = _;
window.$ = window.jQuery = jQuery;
window.bootstrap = bootstrap;
window.axios = axios;

axios.defaults.headers.common["X-Requested-With"] = "XMLHttpRequest";

const token = document.head.querySelector('meta[name="csrf-token"]');
if (token) {
    axios.defaults.headers.common["X-CSRF-TOKEN"] = token.content;
} else {
    console.error("CSRF token not found: https://laravel.com/docs/csrf#csrf-x-csrf-token");
}
