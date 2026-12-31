// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
export default {
    name: "Aviso de teste",
    setup(api) {
        api.hooks.profileDidOpen.append(() => {
            void api.dialogs.showInfo(`A sua extensão abriu ${navigator.onLine ? "com" : "sem"} internet.`);
        });
        api.onUnload(() => {});
    },
};
