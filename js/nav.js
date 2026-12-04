// Navigacija preko hash-a: #/ , #/g/<id> , #/join/<id>
let inApp = 0;
export function go(path) { inApp++; location.hash = path; }
export function back(fallback = '/') {
  if (inApp > 0) { inApp--; history.back(); }
  else location.replace(`${location.pathname}${location.search}#${fallback}`);
}
