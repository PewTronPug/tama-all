import json,time,unittest,tempfile,subprocess,sys
from pathlib import Path
import http_ece
from cryptography.hazmat.primitives.asymmetric import ec,utils
from cryptography.hazmat.primitives import hashes,serialization
from pywebpush import WebPusher
from send_wake import b64,validate
class SenderTest(unittest.TestCase):
 def test_real_encryption_roundtrip_no_network(self):
  def pub(k):return k.public_key().public_bytes(serialization.Encoding.X962,serialization.PublicFormat.UncompressedPoint)
  client=ec.generate_private_key(ec.SECP256R1());sender=ec.generate_private_key(ec.SECP256R1());vapid=ec.generate_private_key(ec.SECP256R1())
  auth=b'generated-auth!!';assert len(auth)==16
  owner='11111111-1111-4111-8111-111111111111';peer='22222222-2222-4222-8222-222222222222';now=int(time.time()*1000)
  setup={'kind':'tama-private-push-subscription','v':1,'ownerId':owner,'serverKey':b64(pub(vapid)),'subscription':{'endpoint':'https://updates.push.services.mozilla.com/push/v1/generated','keys':{'auth':b64(auth),'p256dh':b64(pub(client))}}}
  wake={'kind':'tama-social-wake','v':1,'id':'33333333-3333-4333-8333-333333333333','room':'44444444-4444-4444-8444-444444444444','from':peer,'to':owner,'edition':'Land','issuedAt':now,'expires':now+60000}
  raw=json.dumps(['tama-social-wake-v1',wake['id'],wake['room'],peer,owner,'Land',now,now+60000],separators=(',',':')).encode()
  r,s=utils.decode_dss_signature(sender.sign(raw,ec.ECDSA(hashes.SHA256())));wake['signature']=b64(r.to_bytes(32,'big')+s.to_bytes(32,'big'))
  import hashlib
  card={'kind':'tama-friend-card','version':3,'id':peer,'proof':{'algorithm':'ECDSA-P256-SHA256','publicKey':b64(pub(sender)),'fingerprint':b64(hashlib.sha256(pub(sender)).digest())}}
  sub,data,ttl=validate(setup,wake,card,'https://updates.push.services.mozilla.com',now);self.assertEqual(ttl,60)
  body=WebPusher(sub).encode(data.encode(),content_encoding='aes128gcm')['body']
  self.assertEqual(json.loads(http_ece.decrypt(body,private_key=client,auth_secret=auth,version='aes128gcm')),wake)
  for wrong in [dict(wake,edition='Sky'),dict(wake,to=peer),dict(wake,expires=now-1)]:
   with self.assertRaises(ValueError):validate(setup,wrong,card,'https://updates.push.services.mozilla.com',now)
  with self.assertRaises(ValueError):validate(setup,wake,card,'https://evil.example',now)
  with tempfile.TemporaryDirectory() as directory:
   files=[]
   for name,obj in [('subscription',setup),('wake',wake),('card',card)]:
    p=Path(directory)/(name+'.json');p.write_text(json.dumps(obj));files.append(str(p))
   command=[sys.executable,'-B',str(Path(__file__).with_name('send_wake.py')),'--subscription',files[0],'--wake',files[1],'--sender-card',files[2],'--expected-origin','https://updates.push.services.mozilla.com']
   out=subprocess.run(command,capture_output=True,text=True,check=True);receipt=json.loads(out.stdout);self.assertEqual(receipt['mode'],'LOCAL ENCRYPTION ONLY');self.assertFalse(receipt['delivered']);self.assertNotIn(setup['subscription']['endpoint'],out.stdout)
   wrong=Path(directory)/'wrong.pem';wrong.write_bytes(sender.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
   invalid=subprocess.run(command+['--send','--vapid-key',str(wrong),'--contact','mailto:generated@example.invalid'],capture_output=True,text=True);self.assertNotEqual(invalid.returncode,0);self.assertIn('does not match',invalid.stderr)

if __name__=='__main__':unittest.main()
