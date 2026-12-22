"""Private operator sender: reviewed subscription + signed reconnect wake.
Dry-run by default; never a multiplayer backend or stock transfer.
"""
import argparse,base64,hashlib,json,re,time
from pathlib import Path
from urllib.parse import urlsplit
from cryptography.hazmat.primitives.asymmetric import ec,utils
from cryptography.hazmat.primitives import hashes,serialization
import requests
from pywebpush import WebPusher,webpush
UUID=re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
EDITIONS={'Land','Water','Sky','Jade Forest','Tropics','Glacier','Neon Planets'}
def b64(x):return base64.urlsafe_b64encode(x).decode().rstrip('=')
def decode(x,n):
 if not isinstance(x,str) or not re.fullmatch(r'[A-Za-z0-9_-]+',x):raise ValueError('Invalid key/signature encoding.')
 try:data=base64.urlsafe_b64decode(x+'='*((-len(x))%4))
 except Exception:raise ValueError('Invalid key/signature encoding.') from None
 if len(data)!=n or b64(data)!=x:raise ValueError('Noncanonical key/signature encoding.')
 return data
def bounded_json(path,cap=65536):
 with Path(path).open('rb') as f:data=f.read(cap+1)
 if len(data)>cap:raise ValueError('Local JSON exceeds bound.')
 def unique(pairs):
  out={}
  for k,v in pairs:
   if k in out:raise ValueError('Duplicate JSON field.')
   out[k]=v
  return out
 return json.loads(data,object_pairs_hook=unique)
def origin_of(endpoint):
 u=urlsplit(endpoint)
 if u.scheme!='https' or not u.hostname or u.username or u.password or u.fragment or u.port not in (None,443):raise ValueError('Expected HTTPS push endpoint.')
 host=u.hostname.lower()
 if host not in {'fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'} and not host.endswith('.push.apple.com'):raise ValueError('Unreviewed push-service origin.')
 return 'https://'+host
def validate(setup,wake,card,expected_origin,now=None):
 now=int(time.time()*1000) if now is None else now
 if set(setup)!={'kind','v','ownerId','serverKey','subscription'} or setup['kind']!='tama-private-push-subscription' or setup['v']!=1 or not UUID.fullmatch(setup['ownerId']):raise ValueError('Invalid private subscription envelope.')
 sub=setup['subscription']
 if set(sub)!={'endpoint','keys'} or set(sub['keys'])!={'auth','p256dh'} or origin_of(sub['endpoint'])!=expected_origin:raise ValueError('Subscription origin/shape not reviewed.')
 for text in (setup['serverKey'],sub['keys']['p256dh']):ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),decode(text,65))
 decode(sub['keys']['auth'],16)
 if set(wake)!={'kind','v','id','room','from','to','edition','issuedAt','expires','signature'} or wake['kind']!='tama-social-wake' or wake['v']!=1 or not all(isinstance(wake[x],str) and UUID.fullmatch(wake[x]) for x in ['id','room','from','to']) or wake['from']==wake['to'] or wake['to']!=setup['ownerId'] or wake['edition'] not in EDITIONS or type(wake['issuedAt']) is not int or type(wake['expires']) is not int or wake['issuedAt']>now or wake['expires']<=now or not 0<wake['expires']-wake['issuedAt']<=60000:raise ValueError('Signed wake is invalid, stale or wrong recipient.')
 if card.get('kind')!='tama-friend-card' or card.get('version')!=3 or card.get('id')!=wake['from']:raise ValueError('Reviewed sender card does not match wake.')
 proof=card.get('proof',{})
 if set(proof)!={'algorithm','publicKey','fingerprint'} or proof['algorithm']!='ECDSA-P256-SHA256':raise ValueError('Pinned sender proof required.')
 raw=decode(proof['publicKey'],65)
 if b64(hashlib.sha256(raw).digest())!=proof['fingerprint']:raise ValueError('Pinned sender fingerprint differs.')
 public=ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(),raw)
 sig=decode(wake['signature'],64)
 payload=json.dumps(['tama-social-wake-v1',wake['id'],wake['room'],wake['from'],wake['to'],wake['edition'],wake['issuedAt'],wake['expires']],separators=(',',':'),ensure_ascii=False).encode()
 try:public.verify(utils.encode_dss_signature(int.from_bytes(sig[:32],'big'),int.from_bytes(sig[32:],'big')),payload,ec.ECDSA(hashes.SHA256()))
 except Exception:raise ValueError('Signed wake proof refused.') from None
 return sub,json.dumps(wake,separators=(',',':'),ensure_ascii=False),max(1,min(60,(wake['expires']-now)//1000))
class NoRedirectSession(requests.Session):
 def post(self,*args,**kwargs):
  kwargs['allow_redirects']=False
  return super().post(*args,**kwargs)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--subscription',required=True);p.add_argument('--wake',required=True);p.add_argument('--sender-card',required=True);p.add_argument('--expected-origin',required=True);p.add_argument('--vapid-key');p.add_argument('--contact');p.add_argument('--send',action='store_true');args=p.parse_args()
 try:
  setup=bounded_json(args.subscription);wake=bounded_json(args.wake);card=bounded_json(args.sender_card);sub,data,ttl=validate(setup,wake,card,args.expected_origin)
  if not args.send:
   encrypted=WebPusher(sub).encode(data.encode(),content_encoding='aes128gcm')['body'];print(json.dumps({'mode':'LOCAL ENCRYPTION ONLY','signedWakeValidated':True,'ciphertextBytes':len(encrypted),'ttl':ttl,'delivered':False}));return
  if not args.vapid_key or not args.contact or not args.contact.startswith('mailto:') or '@' not in args.contact:raise ValueError('Explicit private VAPID PEM and contact required for sending.')
  with Path(args.vapid_key).open('rb') as f:private=serialization.load_pem_private_key(f.read(16385),password=None)
  if not isinstance(private,ec.EllipticCurvePrivateKey) or not isinstance(private.curve,ec.SECP256R1):raise ValueError('Expected private P-256 VAPID key.')
  actual=b64(private.public_key().public_bytes(serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint))
  if actual!=setup['serverKey']:raise ValueError('Sender VAPID public key does not match reviewed subscription.')
  sub,data,ttl=validate(setup,wake,card,args.expected_origin)
  with NoRedirectSession() as session:
   response=webpush(sub,data,vapid_private_key=args.vapid_key,vapid_claims={'sub':args.contact,'aud':args.expected_origin},ttl=ttl,timeout=10,content_encoding='aes128gcm',requests_session=session)
   if response.status_code not in (200,201,202):raise ValueError('Push gateway did not accept request.')
  print(json.dumps({'mode':'EXTERNAL PUSH GATEWAY ACCEPTED','httpStatus':response.status_code,'deviceDeliveryVerified':False}))
 except Exception as ex:
  # Do not print endpoint tokens, auth keys, payloads, private keys or server response bodies.
  if isinstance(ex,ValueError):raise SystemExit(str(ex))
  raise SystemExit('Push operation failed; verify local fixtures and gateway without sharing private subscription or key.') from None
if __name__=='__main__':main()
