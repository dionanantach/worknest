// Real openid-client verifier; synthetic signed JWTs and in-memory HTTPS AS transport.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync,sign } from 'node:crypto';
import * as oidc from 'openid-client';
const issuer='https://accounts.google.com',clientId='synthetic-client';
const pair=generateKeyPairSync('rsa',{modulusLength:2048});
const other=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...pair.publicKey.export({format:'jwk'}),kid:'test-key',alg:'RS256',use:'sig'};
function jwt(changes={},key=pair.privateKey){
  const now=Math.floor(Date.now()/1000);
  const parts=[{alg:'RS256',kid:'test-key'}, {iss:issuer,aud:clientId,sub:'synthetic-subject',iat:now,exp:now+300,nonce:'expected-nonce',...changes}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url'));
  return [...parts,sign('RSA-SHA256',Buffer.from(parts.join('.')),key).toString('base64url')].join('.');
}
async function grant(token,state='expected-state'){
  const config=new oidc.Configuration({issuer,token_endpoint:'https://synthetic.invalid/token',jwks_uri:'https://synthetic.invalid/jwks',id_token_signing_alg_values_supported:['RS256']},clientId,'synthetic-secret');
  config[oidc.customFetch]=async(url,options)=>{
    if(String(url).endsWith('/jwks'))return Response.json({keys:[jwk]});
    assert.ok(String(options.body).includes('code_verifier=synthetic-verifier'));
    return Response.json({access_token:'synthetic-access',token_type:'Bearer',expires_in:300,id_token:token});
  };
  oidc.enableNonRepudiationChecks(config);
  return oidc.authorizationCodeGrant(config,new URL('http://127.0.0.1:3000/api/auth/callback?code=synthetic-code&state='+state),{expectedState:'expected-state',expectedNonce:'expected-nonce',pkceCodeVerifier:'synthetic-verifier',idTokenExpected:true});
}
test('actual OIDC validator accepts signed baseline and rejects issuer/audience/expiry/nonce/signature/state attacks',async()=>{
  assert.equal((await grant(jwt())).claims().sub,'synthetic-subject');
  for(const [name,token,state] of [
    ['issuer',jwt({iss:'https://attacker.invalid'})],['audience',jwt({aud:'other-client'})],
    ['expiry',jwt({exp:Math.floor(Date.now()/1000)-1000})],['nonce',jwt({nonce:'wrong'})],
    ['signature',jwt({},other.privateKey)],['state',jwt(),'wrong-state'],
  ])await assert.rejects(()=>grant(token,state),undefined,name);
});
