/* MINA Official • 2026-12-28. One explicitly opted-in stream, no automatic page views. */
(() => {
  'use strict';
  const host = 'https://djnaoyaman.github.io';
  const measurement = 'G-H8FLV1B8H1';
  const container = 'GTM-5C8NB8QH';
  const site = 'djkiyo', category = 'music', group = 'mixtape_archive';
  // Fixed public paths only. Keep this list in sync with the published edition.
  const pages = new Set(["/djkiyo/","/djkiyo/about/","/djkiyo/archive/","/djkiyo/mixes/3-years-anniversary-mix-72b91f7c/","/djkiyo/mixes/30-minutes-of-slum-village-b47f6c4e/","/djkiyo/mixes/90s-heritage-pt-1-a9d5378d/","/djkiyo/mixes/90s-heritage-pt-2-217c55d6/","/djkiyo/mixes/94-tape-21d339cb/","/djkiyo/mixes/9th-wonder-trademarksound-series-vol-4-5d4f7b10/","/djkiyo/mixes/a-takahiro-morita-film-original-motion-picture-soundtrack-underground-broadcas-47112fcd/","/djkiyo/mixes/asamoya-mr-sunset/","/djkiyo/mixes/autumn-madness-2-cf56206f/","/djkiyo/mixes/autumn-madness-3-08a5f84b/","/djkiyo/mixes/autumn-madness-4-7dbfb074/","/djkiyo/mixes/autumn-madness-5-a2484c84/","/djkiyo/mixes/autumn-madness-9f5ea0be/","/djkiyo/mixes/back-on-the-trail-1990-1992-4a5b5674/","/djkiyo/mixes/back-on-the-trail-1993-1995-fe179651/","/djkiyo/mixes/barbar-shop-flavor-95b7740c/","/djkiyo/mixes/bastard-jazz-presents-hear-no-evil-see-no-evil-speak-no-evil-33f8c430/","/djkiyo/mixes/beatstrumental-contemporary-vol-1-890a4631/","/djkiyo/mixes/beatstrumental-contemporary-vol-2-74acd5bd/","/djkiyo/mixes/beatstrumental-contemporary-vol-3-midnight-special-2e6a30c2/","/djkiyo/mixes/before-after-d17668c5/","/djkiyo/mixes/belyni-9th-anniversary-2013-summer-jam-mix-7d5fd5f7/","/djkiyo/mixes/billion-way-of-listen/","/djkiyo/mixes/blend-source-cb5a9802/","/djkiyo/mixes/blendy/","/djkiyo/mixes/blues-blues-8e432ce8/","/djkiyo/mixes/boot-leggin-dj-kiyo-remixes-c276466d/","/djkiyo/mixes/bootleggers-paradise-22fe6d79/","/djkiyo/mixes/brazil-brazil-9f688eec/","/djkiyo/mixes/breakestra-limited-edition-b1e3ba05/","/djkiyo/mixes/chill-out-jazzy-breaks-3b34fc77/","/djkiyo/mixes/cisco-r-b-fair-98-760dbaaf/","/djkiyo/mixes/clutter-pack-vol-2-26-summer-edition/","/djkiyo/mixes/clutter-pack-volume-one-6a73fdab/","/djkiyo/mixes/conception-460af379/","/djkiyo/mixes/creation-rockers-06d8c21c/","/djkiyo/mixes/cristmas-ep-9a6c1ea3/","/djkiyo/mixes/da-cypher-a7230316/","/djkiyo/mixes/daily-things-jazzy-sport-x-beams-t-e1f9e1ba/","/djkiyo/mixes/deep-rooted-4ef9d6c8/","/djkiyo/mixes/dream-match-94dcf9e2/","/djkiyo/mixes/dusk-till-dawn-8d0f3fe6/","/djkiyo/mixes/end-of-summer-1999-raw-rip-from-original-cassette-tape-ad2278b4/","/djkiyo/mixes/end-of-summer-2023-2d1aa483/","/djkiyo/mixes/erick-sermon-trademarksound-series-vol-8-b28a75e7/","/djkiyo/mixes/five-blunt-burning-side-a-db4863a5/","/djkiyo/mixes/four-mat-studio-03252003-39ec13b4/","/djkiyo/mixes/four-mat-studio-04302004-fb87c02d/","/djkiyo/mixes/four-mat-studio-05152003-feeb778a/","/djkiyo/mixes/freak-10th-anniversary-mix-a62e4c41/","/djkiyo/mixes/fresh-dirty-2-63f469cd/","/djkiyo/mixes/fresh-dirty-3-7e693e01/","/djkiyo/mixes/fresh-dirty-4-5a07af05/","/djkiyo/mixes/fresh-push-breakin-693b7ddb/","/djkiyo/mixes/freshmode-ed26ab1b/","/djkiyo/mixes/fugumix-d4ad4f45/","/djkiyo/mixes/give-me-a-break-7d1ad41b/","/djkiyo/mixes/good-vibes-only-b93684f6/","/djkiyo/mixes/guideline-46f62598/","/djkiyo/mixes/headgear-b72e4a57/","/djkiyo/mixes/healing-basics-2-5-aae11b59/","/djkiyo/mixes/healing-basics-2-fbcbbf85/","/djkiyo/mixes/healing-basics-3-5-e4dad1a0/","/djkiyo/mixes/healing-basics-4-5-9bb00519/","/djkiyo/mixes/healing-basics-4-8384634f/","/djkiyo/mixes/healing-basics-46ed1093/","/djkiyo/mixes/healing-basics-5-11819117/","/djkiyo/mixes/healing-basics-6-7add04b4/","/djkiyo/mixes/heavysick-zero-10th-anniversary-live-mix-4b4ff86d/","/djkiyo/mixes/hi-tek-trademarksound-series-vol-3-df3576a4/","/djkiyo/mixes/high-school-high-251cab16/","/djkiyo/mixes/higher-level-vol-1-4c1fc873/","/djkiyo/mixes/higher-level-vol-3-1cbb1e1d/","/djkiyo/mixes/higher-than-ever/","/djkiyo/mixes/honey-records-10th-anniversary-mix-ae4cef2c/","/djkiyo/mixes/hydeout-sound-lab-11-30-sat-loop-d28ff5fe/","/djkiyo/mixes/ichiro-trademark-sound-mix-535ac59d/","/djkiyo/mixes/ima-07-latest-hip-hop-mix-mixed-by-dj-kiyo-43a8490f/","/djkiyo/mixes/ima-17-latest-hip-hop-mix-mixed-by-dj-kiyo-027803bf/","/djkiyo/mixes/inspiration-box-cbff62eb/","/djkiyo/mixes/instinct-rep-d91ef3b4/","/djkiyo/mixes/it-s-a-new-standard-of-the-underground-a6fb755f/","/djkiyo/mixes/iwawaki-fm-18-fc3541a1/","/djkiyo/mixes/j-dilla-dedication-mix-were-yancy-children-re-issue-45393340/","/djkiyo/mixes/jazz-loves-dub-ep/","/djkiyo/mixes/jipang-beats-28a42637/","/djkiyo/mixes/joey-beat-tape-7649df91/","/djkiyo/mixes/knxwledge-mixed-by-dj-kiyo-f644c7be/","/djkiyo/mixes/lazy-replay-149d5673/","/djkiyo/mixes/lazy-replay-mixed-by-dj-kiyo-b70b0755/","/djkiyo/mixes/link-premiere-party-live-mix-73635c2a/","/djkiyo/mixes/live-at-home-2d54a227/","/djkiyo/mixes/live-at-the-do-over-tokyo-2013-10-13-b1faed24/","/djkiyo/mixes/lost-found-vol-01/","/djkiyo/mixes/lougin-d9acb5a1/","/djkiyo/mixes/lucky-cat-special/","/djkiyo/mixes/madlib-trademarksound-series-vol-1-2fa83e59/","/djkiyo/mixes/madlib-trademarksound-series-vol-2-47da718c/","/djkiyo/mixes/maintain-the-focus-104638e9/","/djkiyo/mixes/matte-plants-selected-mixed-by-dj-kiyo-3982341c/","/djkiyo/mixes/melting-body-music-vol-1-336fe7c3/","/djkiyo/mixes/melting-body-music-vol-1-5-0e6699fa/","/djkiyo/mixes/melting-body-music-vol-2-bcb0312c/","/djkiyo/mixes/melting-body-music-vol-3-ea752f0b/","/djkiyo/mixes/melting-body-music-vol-4-7f6b51d1/","/djkiyo/mixes/mighty-90-s-beatlogy-chill-773b6078/","/djkiyo/mixes/mighty-90-s-beatlogy-ill-ead5c163/","/djkiyo/mixes/mighty-90-s-beatlogy-vol-3-adc19845/","/djkiyo/mixes/mighty-90-s-beatlogy-vol-4-4852e686/","/djkiyo/mixes/mighty-90-s-beatlogy-vol-5-r-b-edition-1faf1744/","/djkiyo/mixes/million-way-of-listen/","/djkiyo/mixes/mix-6b92bb98/","/djkiyo/mixes/mix-mas-tape-1c8c8fa6/","/djkiyo/mixes/moriocan-bootleg-mix-9c2f712f/","/djkiyo/mixes/multiplex-d0170485/","/djkiyo/mixes/my-keys-18d8264c/","/djkiyo/mixes/neo-comfort-13-8/","/djkiyo/mixes/neo-comfort-14/","/djkiyo/mixes/neo-comfort-5e58b49e/","/djkiyo/mixes/neo-comfort-vol-10-8b415b05/","/djkiyo/mixes/neo-comfort-vol-11-91f4d013/","/djkiyo/mixes/neo-comfort-vol-12-866193f5/","/djkiyo/mixes/neo-comfort-vol-13-3ebc66a1/","/djkiyo/mixes/neo-comfort-vol-13-5-49dce19f/","/djkiyo/mixes/neo-comfort-vol-13-8-1beab182/","/djkiyo/mixes/neo-comfort-vol-2-quiet-night-8336e4cb/","/djkiyo/mixes/neo-comfort-vol-3-5-dawn-4fc5fe44/","/djkiyo/mixes/neo-comfort-vol-3-moon-light-32491477/","/djkiyo/mixes/neo-comfort-vol-4-6deef38e/","/djkiyo/mixes/neo-comfort-vol-5-good-morning-sunshine-cdb686ef/","/djkiyo/mixes/neo-comfort-vol-6-twilight-moon-0e093a12/","/djkiyo/mixes/neo-comfort-vol-7-0af31797/","/djkiyo/mixes/neo-comfort-vol-8-0049b5a6/","/djkiyo/mixes/neo-comfort-vol-9-a443f2fc/","/djkiyo/mixes/next-heritage-388448e3/","/djkiyo/mixes/next-heritage-pt-2-4735f42e/","/djkiyo/mixes/night-shift-keep-in-music-project-vol-1-d1681259/","/djkiyo/mixes/nippon-raw-cuisine-7b76ae93/","/djkiyo/mixes/no-school-rules-9b99c6ec/","/djkiyo/mixes/nottz-trademarksound-series-vol-9-d4da0337/","/djkiyo/mixes/nyc-06a1907d/","/djkiyo/mixes/oilworks-technics-mix-2012-9e9a12ee/","/djkiyo/mixes/once-upon-a-time-in-the-east-fbcbcf1e/","/djkiyo/mixes/onsen-mix-2-cded8db3/","/djkiyo/mixes/oreno-classic/","/djkiyo/mixes/output-studio-03122008-7e0f15bb/","/djkiyo/mixes/output-studio-09112009-08536b6d/","/djkiyo/mixes/part-time-rockers-9b25991f/","/djkiyo/mixes/pillow-talk/","/djkiyo/mixes/plug-researcher-9e4ccdb7/","/djkiyo/mixes/primitivism-81a059dd/","/djkiyo/mixes/r-b-flava-mix-95-bonus-mix-bcaf53c8/","/djkiyo/mixes/r-b-joint-day-night-5a79df08/","/djkiyo/mixes/random-ep-607707a8/","/djkiyo/mixes/recd-8dc8e91f/","/djkiyo/mixes/remix-ep-fresh-dirty-vol-1-a615e2bc/","/djkiyo/mixes/rotf-return-of-the-fat-030313-1-a993ef30/","/djkiyo/mixes/royalty-30th-anniv/","/djkiyo/mixes/sal-95ee0d3a/","/djkiyo/mixes/september-chill-204241b1/","/djkiyo/mixes/slow-mood-96-bonus-mix-32066566/","/djkiyo/mixes/slum-village-j-dilla-a-k-a-jay-dee-mix-5eb4e267/","/djkiyo/mixes/smooth-operator-ef572605/","/djkiyo/mixes/smooth-sailing-c4d79517/","/djkiyo/mixes/spring-madness-2-ae6842e8/","/djkiyo/mixes/spring-madness-3-b78efaff/","/djkiyo/mixes/spring-madness-4-f77c7ca2/","/djkiyo/mixes/spring-madness-8122cbc6/","/djkiyo/mixes/statik-selektah-trademarksound-series-vol-6-a81e78c6/","/djkiyo/mixes/steps-3/","/djkiyo/mixes/steps-979cfabc/","/djkiyo/mixes/steps2-f33812a1/","/djkiyo/mixes/substream-8400a912/","/djkiyo/mixes/substream-cassette-royalty-006/","/djkiyo/mixes/summer-madness-2-d8f71b57/","/djkiyo/mixes/summer-madness-3-71fdb29b/","/djkiyo/mixes/summer-madness-4-cc892657/","/djkiyo/mixes/summer-madness-5-7390dac5/","/djkiyo/mixes/summer-madness-6/","/djkiyo/mixes/summer-madness-7836a55f/","/djkiyo/mixes/sv-beat-tape-bfc44d52/","/djkiyo/mixes/the-alchemist-trademarksound-series-vol-5-aeccb965/","/djkiyo/mixes/the-basis-fe04a32f/","/djkiyo/mixes/the-beatles-beatlogy-2-remixes-b5301d54/","/djkiyo/mixes/the-beatles-beatlogy-78463b84/","/djkiyo/mixes/the-boot-conductor-blend-exclusive-1994-2004-0fe1f157/","/djkiyo/mixes/the-boot-conductor-bootleg-exclusive-1994-2004-3dd97a29/","/djkiyo/mixes/they-comeout-from-their-space-8d340cff/","/djkiyo/mixes/through-the-seasons-be87a8d3/","/djkiyo/mixes/tight-vol-12-dj-kiyo-1d28e086/","/djkiyo/mixes/time-files-11493c46/","/djkiyo/mixes/tms07-pete-rock/","/djkiyo/mixes/tone-and-tune-91bd923b/","/djkiyo/mixes/towa-tei-megamix-9d621805/","/djkiyo/mixes/true-school-underground-contemporary-mix-vol-1-18491b4c/","/djkiyo/mixes/true-school-underground-contemporary-mix-vol-2-609ebdac/","/djkiyo/mixes/true-school-underground-contemporary-mix-vol-3-87a28efc/","/djkiyo/mixes/unbelievable/","/djkiyo/mixes/underground-railroad-4-east-coastin-0e7de963/","/djkiyo/mixes/unstoppable/","/djkiyo/mixes/urban-eskimo-79aa306c/","/djkiyo/mixes/urban-next-d24b12a5/","/djkiyo/mixes/we-re-yancey-children-dedicated-to-j-dilla-mix-vol-1-cf88d8c8/","/djkiyo/mixes/winter-madness-2c0a96d3/","/djkiyo/mixes/year-of-the-dragon-1fb9efe0/","/djkiyo/mixes/zacro-lounge-sampler-c7449986/","/djkiyo/series/","/djkiyo/tracks/"]);
  const normalize = () => location.pathname.replace(/\/index\.html$/, '/');
  const path = normalize();
  if (location.origin !== host || !pages.has(path) || window.top !== window.self || window.__minaOfficial) return;
  const panel = document.querySelector('[data-mina-consent]');
  if (!panel || window.gtag || window.google_tag_manager ||
      document.querySelector('script[src*="googletagmanager.com/"]')) return;
  window.__minaOfficial = true;
  const consent = 'mina:consent:' + site + ':v1';
  const disable = 'ga-disable-' + measurement;
  const internal = ['mina:production','mina:opt-out','mina_internal','mina_analytics_disabled',
                    'mina.kpp.internal','kpp_internal','mina.kikizake.internal','buncho.analytics.qa'];
  const item = path.slice('/djkiyo/'.length).replace(/\/$/,'').replace(/\//g,'_') || 'index';
  const page = Object.freeze({
    site_id: site, site_category: category, content_group: group, content_id: item,
    page_location: host + path, page_title: 'DJ KIYO MIXTAPE ARCHIVE' + ' | ' + item, page_referrer: ''
  });
  let started = false, stopped = false, failed = false;
  const on = value => value === '1' || value === 'true';
  function choice() {
    try {
      const query = new URLSearchParams(location.search);
      if (query.has('q') || query.has('search')) return 'blocked';
      if (query.get('mina_no_track') === '1' || query.get('mina_internal') === '1') {
        localStorage.setItem('mina:production','1');
        return 'blocked';
      }
      if (location.origin !== host || normalize() !== path || navigator.webdriver || /CodexBrowser|HeadlessChrome/i.test(navigator.userAgent || '') ||
          navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
          window.minaOptOut || window.__MINA_INTERNAL__ || window['ga-disable-G-S4MXG0VK42'] ||
          (window[disable] && !stopped) ||
          Object.keys(window).some(k => k.startsWith('ga-disable-') && k !== disable && window[k]) ||
          internal.some(k => on(localStorage.getItem(k)) || on(sessionStorage.getItem(k))) ||
          localStorage.getItem('analytics_consent') === 'denied' ||
          /(?:^|;\s*)(?:(?:mina_internal|mina_analytics_disabled|kpp_internal|mina:production|mina:opt-out)=(?:1|true)|analytics_consent=denied)(?:;|$)/.test(document.cookie) ||
          [...query.keys()].some(k => /^(?:(?:qa|debug|preview|test|analytics|release|mina_preview|mina_internal|mina_no_track)(?:$|[_-])|gtm_)/i.test(k)) ||
          query.get('via') === 'test' || /^#(?:preview|debug|qa|test|gtm_)/i.test(location.hash)) return 'blocked';
      return localStorage.getItem(consent) === 'granted' ? 'granted' : 'denied';
    } catch { return 'blocked'; }
  }
  function stop() {
    if (started) {
      window[disable] = true;
      stopped = true;
    }
  }
  // Explicit lists prevent raw search terms, names and arbitrary URLs entering events.
  function params(name, p) {
    if (name === 'share' && ['native','copy_link'].includes(p.method)) {
      return {method:p.method};
    }
    if (name === 'select_content' && p.content_type === 'mixtape' && typeof p.item_id === 'string' && pages.has('/djkiyo/mixes/' + p.item_id + '/')) return {content_type:'mixtape',target_content_id:p.item_id};
    if (name === 'outbound_click') return {};
    if (name === 'archive_filter' && ['series-filter','type-filter','format-filter','sort-filter'].includes(p.filter_name)) return {filter_name:p.filter_name};
    return null;
  }
  function tag() { window.dataLayer.push(arguments); }
  function publish(name, fields) {
    if (stopped || failed || document.prerendering || choice() !== 'granted') {
      if (started && choice() !== 'granted') stop();
      return false;
    }
    tag('event', name, {...page, ...fields, send_to:measurement});
    return true;
  }
  window.minaTrack = (name, p = {}) => {
    try {
      if (!started || name === 'page_view') return false;
      const safe = params(name, p);
      return safe !== null && publish(name, safe);
    } catch { return false; }
  };
  function start() {
    if (started || stopped || failed || document.prerendering || choice() !== 'granted') return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    tag('consent','default',{analytics_storage:'granted', ad_storage:'denied',
      ad_user_data:'denied', ad_personalization:'denied', personalization_storage:'denied'});
    tag('set',{...page, send_page_view:false, allow_google_signals:false,
      allow_ad_personalization_signals:false, ads_data_redaction:true, url_passthrough:false});
    window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
    const tagScript = document.createElement('script');
    tagScript.async = true;
    tagScript.referrerPolicy = 'no-referrer';
    tagScript.src = 'https://www.googletagmanager.com/gtm.js?id=' + container;
    tagScript.onerror = () => { failed = true; stop(); refresh(); };
    document.head.appendChild(tagScript);
    publish('page_view', {});
  }
  function button(label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mina-choice';
    b.textContent = label;
    return b;
  }
  const toggle = button('アクセス解析の設定');
  const details = document.createElement('span');
  details.className = 'mina-details';
  details.hidden = true;
  details.id = 'mina-analytics-details';
  toggle.setAttribute('aria-controls',details.id);
  toggle.setAttribute('aria-expanded','false');
  const yes = button('許可する'), no = button('許可しない');
  details.append(' この作品の閲覧と操作を、サイト改善のためGoogle アナリティクスで集計します。許可するとCookieを使います。広告には利用しません。いつでも変更できます。 ',yes,' ',no);
  panel.append(toggle,details);
  function refresh() {
    const state = choice();
    if (state !== 'granted') stop();
    else try { start(); } catch { failed = true; stop(); }
    yes.disabled = state === 'blocked';
    toggle.setAttribute('aria-pressed',String(state === 'granted' && !failed && !stopped));
    toggle.textContent = 'アクセス解析の設定　' + (failed ? '読込失敗' : state !== 'granted' ? 'オフ' :
      stopped ? '次の表示からオン' : 'オン');
  }
  toggle.addEventListener('click', () => {
    details.hidden = !details.hidden;
    toggle.setAttribute('aria-expanded',String(!details.hidden));
    refresh();
  });
  function choose(value) {
    try {
      if (value === 'denied' || choice() !== 'blocked') localStorage.setItem(consent,value);
    } catch { stop(); }
    details.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    refresh();
    toggle.focus();
  }
  yes.addEventListener('click', () => choose('granted'));
  no.addEventListener('click', () => choose('denied'));
  ['pageshow','storage','popstate','hashchange'].forEach(e => window.addEventListener(e,refresh));
  ['visibilitychange','prerenderingchange'].forEach(e => document.addEventListener(e,refresh));
  window.kiyoTrack = (name,p={}) => window.minaTrack(name,name==='share'?{method:p.method==='copy'?'copy_link':p.method}:p);
  document.addEventListener('click',event=>{
    if (!event.isTrusted) return;
    const link=event.target.closest?.('a[href]'); if(!link)return;
    let url;try {url=new URL(link.href,location.href);}catch{return;}
    if (url.origin!==location.origin && ['https:','http:'].includes(url.protocol)) {
      window.kiyoTrack('outbound_click');return;
    }
    const m=url.pathname.match(/^\/djkiyo\/mixes\/([a-zA-Z0-9_-]+)\/$/);
    if(m && url.origin===location.origin)window.kiyoTrack('select_content',{content_type:'mixtape',item_id:m[1]});
  });
  document.addEventListener('change',event=>{
    if(event.isTrusted)window.kiyoTrack('archive_filter',{filter_name:event.target.id});
  });
  refresh();
})();
