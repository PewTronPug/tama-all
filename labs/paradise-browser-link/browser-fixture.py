from pathlib import Path
from http import HTTPStatus
from websockets.http11 import Response
from websockets.datastructures import Headers
from websockets.asyncio.server import serve
from relay import relay, room_pattern
import asyncio, sys
root=Path(sys.argv[1]).resolve()
types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'}
def assets(conn,req):
    if room_pattern.fullmatch(req.path): return None
    p=(root/req.path.lstrip('/')).resolve()
    if p.parent!=root or p.suffix not in types or not p.is_file():
        return conn.respond(HTTPStatus.NOT_FOUND,'not found')
    b=p.read_bytes()
    return Response(200,'OK',Headers([('Content-Type',types[p.suffix]),('Content-Length',str(len(b)))]),b)
async def main():
    async with serve(relay,'127.0.0.1',0,process_request=assets,
                     origins=[reorigin],max_size=4104,max_queue=4,compression=None) as s:
        print(s.sockets[0].getsockname()[1],flush=True)
        await asyncio.Future()
# Local ephemeral test only. Refuse all non-loopback browser origins.
import re
reorigin=re.compile(r'http://127\.0\.0\.1:[0-9]+')
asyncio.run(main())
