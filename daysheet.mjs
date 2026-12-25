// Keep the signed v0.8.0 app and Daysheet on one release feed.
// Accept only public paths. Do not forward browser credentials or cookies.
const releases = 'https://nadi-web-apk.ravenzacreative.workers.dev';
const site = 'https://nadi.daysheet.id';

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
    }
    if (pathname === '/admin' || pathname === '/admin/') {
      return Response.redirect('https://sijagoexcel.daysheet.id/admin#nadi', 302);
    }
    const metadata = pathname === '/api/version' || pathname === '/api/release';
    const apk = /^\/downloads\/stable\/[1-9]\d{0,9}$/.test(pathname);
    if (!metadata && !apk) {
      if (/^\/(api|downloads)\//.test(pathname)) return new Response(null, {status:404});
      return env.ASSETS.fetch(request);
    }
    try {
      const upstream = new URL(pathname, releases);
      if (metadata) upstream.searchParams.set('channel',searchParams.get('channel') || 'stable');
      const response = await fetch(upstream.href, {
        method: metadata ? 'GET' : request.method, redirect: 'error'
      });
      if (response.status !== 200) return new Response(null,{status:response.status});
      if (apk) {
        if (response.headers.get('content-type') !== 'application/vnd.android.package-archive') {
          throw Error('Unexpected APK response');
        }
        return new Response(response.body,{headers:response.headers});
      }
      const release = await response.json();
      if (release.available) {
        const path = '/downloads/stable/' + release.build;
        if (!Number.isSafeInteger(release.build) || release.build < 1 ||
            release.download_url !== releases + path) throw Error('Invalid build');
        release.download_url = site + path;
      }
      const headers = {'Cache-Control':'no-store','Content-Type':'application/json'};
      return new Response(request.method==='HEAD'?null:JSON.stringify(release),{headers});
    } catch {
      return Response.json({error:'Rilis tidak dapat dimuat.'},{status:502});
    }
  }
};
