"""Optional local relay; secure mode is a private reverse-proxy backend, not a public service."""
import argparse, asyncio, json, re, time
from urllib.parse import urlsplit
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
ROOMS={}
ROOM_ID=re.compile(r'[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}')
LEGACY=re.compile(r'/social/('+ROOM_ID.pattern+r')$')
LOCAL_ORIGIN=re.compile(r'^http://(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?$')
READY='TAMA-RELAY-READY-V1'
ACTIVE=0

def origin_for_proxy(value):
 if not isinstance(value,str) or len(value)>256 or any(c.isspace() or ord(c)<32 for c in value):raise ValueError('Invalid HTTPS origin')
 p=urlsplit(value);port=p.port
 if p.scheme!='https' or not p.hostname or p.username or p.password or p.path or p.query or p.fragment or p.netloc!=value[8:] or '*' in value:raise ValueError('Specify one exact HTTPS app origin (no path or wildcard).')
 return value

def join_room(frame):
 if not isinstance(frame,str) or len(frame.encode())>128:raise ValueError('Invalid join frame')
 def strict_object(pairs):
  result={}
  for k,v in pairs:
   if k in result:raise ValueError('Duplicate join field')
   result[k]=v
  return result
 x=json.loads(frame,object_pairs_hook=strict_object)
 if not isinstance(x,dict) or set(x)!= {'v','kind','room'} or type(x['v']) is not int or x['v']!=1 or x['kind']!='join' or not isinstance(x['room'],str) or not ROOM_ID.fullmatch(x['room']):raise ValueError('Invalid join frame')
 return x['room']

async def handler(ws,secure=False):
 global ACTIVE
 if ACTIVE>=256:
  await ws.close(1008,'Relay busy');return
 ACTIVE+=1;entry=None;room=None
 try:
  if secure:
   if ws.request.path!='/social-relay/':raise ValueError('Invalid relay path')
   room=join_room(await asyncio.wait_for(ws.recv(),10))
  else:
   match=LEGACY.fullmatch(ws.request.path)
   if not match:raise ValueError('Invalid room')
   room=match.group(1)
  entry=ROOMS.get(room)
  if entry is None:
   if len(ROOMS)>=128:raise ValueError('Relay busy')
   entry={'peers':set(),'paired':False};ROOMS[room]=entry
  if entry['paired'] or len(entry['peers'])>=2:raise ValueError('Room busy')
  peers=entry['peers'];peers.add(ws)
  if len(peers)==2:
   entry['paired']=True
   await asyncio.gather(*(p.send(READY) for p in tuple(peers)))
  count=0;window=time.monotonic()
  while True:
   frame=await asyncio.wait_for(ws.recv(),90 if entry['paired'] else 60)
   now=time.monotonic()
   if now-window>=10:count=0;window=now
   count+=1
   if count>128 or not isinstance(frame,str) or len(frame.encode())>4096 or frame==READY or len(peers)!=2:raise ValueError('Invalid frame or room')
   other=next(p for p in peers if p is not ws);await other.send(frame)
 except asyncio.TimeoutError:await ws.close(1000,'Relay timeout')
 except (ValueError,TypeError,json.JSONDecodeError):await ws.close(1008,'Relay request refused')
 except ConnectionClosed:pass
 finally:
  ACTIVE-=1
  if entry is not None and ws in entry['peers']:
   peers=entry['peers'];peers.discard(ws)
   for peer in tuple(peers):
    try:await peer.close(1000,'Friend disconnected')
    except ConnectionClosed:pass
   if ROOMS.get(room) is entry:ROOMS.pop(room,None)

async def main(args):
 secure=args.secure_origin is not None
 origins=[origin_for_proxy(args.secure_origin)] if secure else [LOCAL_ORIGIN]
 async def dispatch(ws):await handler(ws,secure)
 async with serve(dispatch,'127.0.0.1',args.port,max_size=4096,max_queue=8,origins=origins,ping_interval=20,ping_timeout=20,open_timeout=5,close_timeout=2,compression=None) as server:
  port=server.sockets[0].getsockname()[1]
  print(f'Tama All private HTTPS reverse-proxy backend: 127.0.0.1:{port} (operator authentication required)' if secure else f'Tama All optional local social relay: ws://127.0.0.1:{port} (desktop test only)',flush=True)
  await asyncio.Future()
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--port',type=int,default=8770);parser.add_argument('--secure-origin',help='Single HTTPS app origin, requires authenticated TLS reverse proxy; binds loopback only.');asyncio.run(main(parser.parse_args()))
