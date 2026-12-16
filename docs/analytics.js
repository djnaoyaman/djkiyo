'use strict';
(() => {
  if (window.__kiyoAnalyticsStarted || location.hostname !== 'djnaoyaman.github.io' || !document.querySelector('script[data-kiyo-ga]')) return;
  window.__kiyoAnalyticsStarted = true;
  const measurementId = 'G-S4MXG0VK42';
  if (window['ga-disable-' + measurementId]) return;
  window.dataLayer = window.dataLayer || [];
  function track() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || track;
  const canonical = document.querySelector('link[rel="canonical"]')?.href || 'https://djnaoyaman.github.io/djkiyo/';
  const cleanReferrer = (() => { try { const u = new URL(document.referrer); return u.origin + u.pathname; } catch { return ''; } })();
  // The Google tag initializes once in the document head. No second config or page_view.
  const names = new Set(['share','select_content','outbound_click','archive_filter']);
  window.kiyoTrack = (name, params = {}) => {
    if (!names.has(name) || window['ga-disable-' + measurementId]) return;
    const safe = {send_to:measurementId,page_location:canonical,page_referrer:cleanReferrer,site_name:'djkiyo'};
    for (const key of ['method','content_type','item_id','target_domain','filter_name']) {
      if (typeof params[key] === 'string' && /^[a-zA-Z0-9_.-]{1,100}$/.test(params[key])) safe[key] = params[key];
    }
    track('event',name,safe);
  };
  document.addEventListener('click', event => {
    const link=event.target.closest?.('a[href]'); if(!link)return;
    let url; try { url=new URL(link.href,location.href); } catch { return; }
    if(url.origin!==location.origin){window.kiyoTrack('outbound_click',{target_domain:url.hostname});return;}
    const match=url.pathname.match(/^\/djkiyo\/mixes\/([a-zA-Z0-9_-]+)\//);
    if(match)window.kiyoTrack('select_content',{content_type:'mixtape',item_id:match[1]});
  });
  document.addEventListener('change', event => {
    if (['series-filter','type-filter','format-filter','sort-filter'].includes(event.target.id)) window.kiyoTrack('archive_filter',{filter_name:event.target.id});
  });
})();
