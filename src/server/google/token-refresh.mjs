import * as oidc from 'openid-client';
export async function refreshGoogleToken(refreshToken){
  const config=await oidc.discovery(new URL('https://accounts.google.com'),process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET,undefined,{execute:[oidc.enableNonRepudiationChecks]});
  const tokens=await oidc.refreshTokenGrant(config,refreshToken);
  return {access_token:tokens.access_token,refresh_token:tokens.refresh_token,expires_at:Date.now()+Number(tokens.expires_in??0)*1000,...(tokens.scope?{scope:tokens.scope}:{})};
}
