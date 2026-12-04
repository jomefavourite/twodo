/** The part of the day the sky band is painted for: morning 5am–noon, afternoon to 6pm, then night. */
export function skyForHour(h: number): "morning" | "afternoon" | "night" {
  return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 18 ? "afternoon" : "night";
}

/**
 * Runs in the page's <head> before anything is drawn. It marks <html> with the sky for this hour
 * (or `?sky=`) and whether this browser holds a sign-in (or is coming back from Google with one), so the loading screen can paint the right
 * sky straight away, and only for people who are signed in. It also keeps the browser's offer to
 * install TwoDo, which can come before the page has started, for the install button (install.ts).
 */
export const BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,skyForHour=${skyForHour.toString()};
var q=new URLSearchParams(location.search).get("sky");
d.dataset.sky=q==="morning"||q==="afternoon"||q==="night"?q:skyForHour(new Date().getHours());
if(new URLSearchParams(location.search).has("code"))d.dataset.auth="";
for(var i=0;i<localStorage.length;i++){if((localStorage.key(i)||"").indexOf("__convexAuthRefreshToken")===0){d.dataset.auth="";break}}
}catch(e){}
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e});
})()`;
