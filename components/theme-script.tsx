export function ThemeScript() {
  const code = `(function(){try{var t=localStorage.getItem('axis-theme')||'system';var d=t==='light'?'light':t==='dark'?'dark':(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=d;document.documentElement.style.colorScheme=d;}catch(e){}})();`
  return <script dangerouslySetInnerHTML={{ __html: code }} />
}
