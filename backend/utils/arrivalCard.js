const {isIP}=require('node:net');
function normalizeEntryUrl(value){
 if(typeof value!=='string')throw Error('Enter a public HTTPS property login URL.');
 const raw=value.trim();
 if(!raw)return '';
 if(raw.length>250||!/^https:\/\/[a-z0-9.-]+\/?$/i.test(raw))throw Error('Use the HTTPS app domain only, without a path, query, fragment, or access details.');
 let url;
 try{url=new URL(raw);}catch{throw Error('Enter a valid HTTPS property app domain.');}
 if(!/^https:\/\//i.test(raw)||url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/')throw Error('Use the public HTTPS app domain root, without a port, credentials, or extra path.');
 // The QR contains only the canonical origin. We do not fetch/DNS-resolve it,
 // claim deployment, or carry access tokens, personal identifiers, or credentials.
 const host=url.hostname.toLowerCase();
 if(isIP(host.replace(/^\[|\]$/g,''))||host.length>253||host.endsWith('.')||
   !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||
   /(?:^|\.)(?:localhost|local|internal|test|invalid|example|home|lan|arpa|onion)$/.test(host)||
   /(?:^|\.)example\.(?:com|org|net)$/.test(host))throw Error('Use a public domain, not localhost, a private network, IP address, or example domain.');
 return url.origin+'/';
}
function normalizeArrivalCard(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'entryUrl'))throw Error('Enter an HTTPS property app URL, or clear it.');
 const entryUrl=normalizeEntryUrl(body.entryUrl);
 if(entryUrl&&body.confirmPublic!==true)throw Error('Confirm this is the intended public sign-in domain and contains no private access details.');
 return {entryUrl};
}
function publicArrivalCard(row){
 try{return {entryUrl:normalizeEntryUrl(row?.entryUrl||''),updatedAt:row?.updatedAt||null,configured:!!row?.entryUrl};}
 catch{return {entryUrl:'',updatedAt:null,configured:false,invalid:true};}
}
module.exports={normalizeEntryUrl,normalizeArrivalCard,publicArrivalCard};
