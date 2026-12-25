/** Runs before the page paints. An address that names a view wins over the saved one. See `detail.ts`. */
export const DETAIL_SCRIPT = `try{var v=new URLSearchParams(location.search).get("view");if(!/^(stats|advanced)$/.test(v))v=localStorage.getItem("view");if(/^(stats|advanced)$/.test(v))document.documentElement.dataset.view=v}catch(e){}`;
