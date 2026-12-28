// Frontend hosted at GitHub Pages shares the existing SejarahOne API.
// Same-origin access is used on the original webapp and local previews.
const SEJARAHONE_API_ORIGIN = location.origin === "https://beanloko.github.io"
  ? "https://checksejarah-beanloko.glisteningmackerel32.chatgpt.site"
  : "";
function sejarahApi(path){
  return SEJARAHONE_API_ORIGIN + path;
}
