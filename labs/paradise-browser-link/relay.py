"""Local relay harness. Deploy only behind existing owner authentication + TLS."""
import asyncio, os, re
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
rooms={}
room_pattern=re.compile(r'/room/[A-Za-z0-9_-]{22,64}')
async def relay(ws):
    request=ws.request
    if request is None or not room_pattern.fullmatch(request.path):
        return await ws.close(1008,'invalid invite')
    name=request.path
    group=rooms.setdefault(name,[])
    if len(rooms)>64 and not group:
        rooms.pop(name,None)
        return await ws.close(1013,'too many rooms')
    if len(group)>=2:
        return await ws.close(1008,'room full')
    group.append(ws)
    try:
        if len(group)==2:
            await asyncio.gather(*(p.send('READY') for p in group))
        while True:
            try: frame=await asyncio.wait_for(ws.recv(),20)
            except TimeoutError: break
            if len(group)!=2 or not isinstance(frame,bytes) or not 8<=len(frame)<=4104:
                await ws.close(1008,'invalid frame')
                break
            peer=group[1] if group[0] is ws else group[0]
            await asyncio.wait_for(peer.send(frame),2)
    except (ConnectionClosed,TimeoutError):
        pass
    finally:
        # Remove room before closing sockets; never splice in a new peer.
        if rooms.get(name) is group: rooms.pop(name)
        await asyncio.gather(*(p.close(1000,'room ended') for p in group))
async def main():
    async with serve(relay,'127.0.0.1',int(os.environ.get('PORT','8873')),
                     origins=[None],max_size=4104,max_queue=4,
                     compression=None,close_timeout=1) as server:
        print(server.sockets[0].getsockname()[1],flush=True)
        await asyncio.Future()
if __name__=='__main__': asyncio.run(main())
