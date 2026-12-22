// Exact opt-in generated fixture. No game, link transport, filesystem,
// firmware, persistent storage or external WASM host functions.
const pinnedSha256='56935fec368eefc2cbb4f19b38a4a5c41c6b0b34aa77c1e9efd949ff9433e2bf';
const abi=['__data_end:global','__heap_base:global','archived_uart_lab_run:function','memory:memory'];
export async function runArchivedParadiseUartWasmFixture(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>1048576)
  throw new TypeError('Expected the separately built Paradise/My Lab UART fixture WASM.');
 const fixture=new Uint8Array(bytes);
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',fixture));
 if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==pinnedSha256)
  throw Error('UART fixture SHA-256 does not match the pinned build.');
 const module=await WebAssembly.compile(fixture);
 if(WebAssembly.Module.imports(module).length!==0)throw Error('UART fixture has unexpected imports.');
 const actual=WebAssembly.Module.exports(module).map(x=>x.name+':'+x.kind).sort();
 if(actual.join(',')!==abi.join(','))throw Error('UART fixture has unexpected exports.');
 const {exports}=await WebAssembly.instantiate(module,{});
 // Rust aborts by trapping on any failed native assertion.
 if(exports.archived_uart_lab_run()!==7)throw Error('UART fixture checks not completed.');
 return Object.freeze({stamp:'SYNTHETIC TEST ONLY',deviceFamily:'archived Paradise and My Lab UART',passed:true,stockVerified:false,unlocks:false,controllerChecks:6,pairedChecks:1,paradiseToMyLab:37,myLabToParadise:29,fifoDepth:16,rxClock:'host-paced',txClock:'guest cycles',gameFlowsVerified:false,networkTested:false});
}
