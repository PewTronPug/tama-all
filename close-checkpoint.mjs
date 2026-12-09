export function createCloseCheckpoint({save,enabled=()=>true}){
  let hidden=null;
  const ensure=(session)=>{
    if(!session||!enabled(session))return Promise.resolve(false);
    if(hidden?.session===session)return hidden.pending;
    const token={session,pending:null};
    hidden=token;
    try{token.pending=Promise.resolve(save(session));}
    catch(error){token.pending=Promise.reject(error);}
    token.pending=token.pending.catch(()=>false);
    return token.pending;
  };
  return {hide:ensure,pagehide:ensure,show(){hidden=null;}};
}
