import { NextRequest,NextResponse } from 'next/server';
export function proxy(request:NextRequest){
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64'),development=process.env.NODE_ENV==='development';
 // Motion and theme tokens use inline style attributes; script execution stays nonce-bound.
 const policy=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development?" 'unsafe-eval'":''}`,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self'",`connect-src 'self'${development?' ws://127.0.0.1:3000 ws://localhost:3000':''}`,"worker-src 'self'","object-src 'none'","base-uri 'self'","frame-ancestors 'none'","frame-src 'none'","form-action 'self' https://accounts.google.com",...(process.env.APP_ENV==='local'?[]:['upgrade-insecure-requests'])].join('; ');
 const incoming=new Headers(request.headers);incoming.set('x-nonce',nonce);incoming.set('Content-Security-Policy',policy);
 const response=NextResponse.next({request:{headers:incoming}});
 response.headers.set('Content-Security-Policy',policy);response.headers.set('X-Content-Type-Options','nosniff');response.headers.set('X-Frame-Options','DENY');response.headers.set('Referrer-Policy','same-origin');response.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 response.headers.set('Cache-Control','private, no-store');
 if(process.env.APP_ENV!=='local'&&request.nextUrl.protocol==='https:')response.headers.set('Strict-Transport-Security','max-age=31536000');
 return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|brand/|offline.html|sw.js|manifest.webmanifest).*)']};
