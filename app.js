(() => {
  const cfg = window.PX_RELEASE || {};
  const $ = id => document.getElementById(id);
  const bilingual = [...document.querySelectorAll("[data-en]")].map(el => [el,el.innerHTML,el.dataset.en]);
  let lang = "fr";
  try { if (localStorage.getItem("px-language")==="en") lang="en"; } catch {}
  const english = () => lang==="en";
  const safeUrl = value => { try { const u=new URL(value); return u.protocol==="https:" && !u.username && !u.password ? u.href : ""; } catch { return ""; } };
  let downloadUrl=safeUrl(cfg.downloadUrl);
  const releaseUrl=safeUrl(cfg.releaseUrl);
  const manifestUrl=safeUrl(cfg.manifestUrl);
  let hash=/^[a-f0-9]{64}$/i.test(cfg.sha256||"")?cfg.sha256.toLowerCase():"";
  let version=cfg.version||"7.0.1";
  let installer=cfg.installer||".exe";
  let status=downloadUrl?"available":"checking";
  const downloadBtn=$("download-button");
  const releaseLink=$("release-link");
  function updateLanguage(){
    document.documentElement.lang=lang;
    for(const [el,fr,en] of bilingual) {
      if(english())el.textContent=en;
      else el.innerHTML=fr;
    }
    $("language").innerHTML=english()?"FR <span>↗</span>":"EN <span>↗</span>";
    $("language").setAttribute("aria-label",english()?"Passer au français":"Switch to English");
    document.querySelectorAll("[data-version]").forEach(e=>e.textContent=version);
    const labels={checking:["Vérification de la publication…","Checking release…"],available:["Installateur disponible","Installer available"],pending:["Installateur pas encore publié.","Installer not published yet."],offline:["Publication impossible à vérifier. Consulte GitHub.","Unable to verify release. Check GitHub."]};
    $("release-state").textContent=labels[status][english()?1:0];
    $("download-filename").textContent=downloadUrl?installer+" · Windows":".exe · Windows";
    if(manifestUrl&&downloadUrl) $("updates-note").textContent=english()?"Paste this URL into the app's Updates menu.":"Colle cette adresse dans le menu Mises à jour du logiciel.";
    $("copy-status").textContent="";$("manifest-status").textContent="";
    downloadBtn.disabled=!downloadUrl;
    $("integrity").hidden=!hash;
    $("sha").textContent=hash;
    $("manifest-box").hidden=!(manifestUrl&&downloadUrl);
    $("manifest-url").textContent=manifestUrl;
  }
  $("language").addEventListener("click",()=>{lang=english()?"fr":"en";try{localStorage.setItem("px-language",lang)}catch{}updateLanguage()});
  downloadBtn.addEventListener("click",()=>{if(downloadUrl)location.assign(downloadUrl)});
  if(releaseUrl){releaseLink.href=releaseUrl;releaseLink.hidden=false}
  async function copy(value, target){
    try{await navigator.clipboard.writeText(value);target.textContent=english()?"Copied":"Copié"}
    catch{target.textContent=english()?"Select and copy the text manually.":"Sélectionne et copie le texte manuellement."}
  }
  $("copy-hash").addEventListener("click",()=>copy(hash,$("copy-status")));
  $("copy-manifest").addEventListener("click",()=>copy(manifestUrl,$("manifest-status")));
  updateLanguage();
  async function discoverRelease(){
    if(downloadUrl)return;
    const repo=cfg.repository||"";
    if(!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)){status="pending";updateLanguage();return}
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),6000);
    try {
      const response=await fetch("https://api.github.com/repos/"+repo+"/releases/latest",{signal:controller.signal,headers:{"Accept":"application/vnd.github+json"}});
      if(response.status===404){status="pending";return}
      if(!response.ok)throw Error("GitHub API");
      const release=await response.json();
      const assets=Array.isArray(release.assets)?release.assets:[];
      // Only a published installer hosted in the configured repository.
      const candidate=assets.find(a=>a.name===cfg.installer)||assets.find(a=>/^PxAutoClicker.*Setup\.exe$/i.test(a.name||""));
      const actual=safeUrl(candidate?.browser_download_url);
      const prefix=("https://github.com/"+repo+"/releases/download/").toLowerCase();
      if(release.draft||release.prerelease||!actual.toLowerCase().startsWith(prefix)){status="pending";return}
      downloadUrl=actual;installer=candidate.name;
      if(/^v?\d+\.\d+\.\d+$/.test(release.tag_name||""))version=release.tag_name.replace(/^v/,"");
      if(/^sha256:[a-f0-9]{64}$/i.test(candidate.digest||""))hash=candidate.digest.slice(7).toLowerCase();
      status="available";
    }catch{status="offline"}finally{clearTimeout(timeout);updateLanguage()}
  }
  discoverRelease();
})();
