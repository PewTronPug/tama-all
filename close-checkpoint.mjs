export function createCloseCheckpoint({save,enabled=()=>true}){
  let hidden=null;
  const ensure=(session)=>{
    if(!session||!enabled(session))return Promise.resolve(false);
    if(hidden?.session===session)return hidden.pending;
    const token={session,pending:null};
    hidden=token;
    try{token.pending=Promise.resolve(save(session));}
    catch(error){token.pending=Promise.reject(error);}
    // A later event can retry a non-acknowledged save. Never retry here,
    // and never evict a newer hidden epoch or a different session.
    token.pending=token.pending.catch(()=>false).then(result=>{
      if(result===true||typeof result?.revision==='string'&&result.revision.length)return result;
      if(hidden===token)hidden=null;
      return false;
    });
    return token.pending;
  };
  return {hide:ensure,pagehide:ensure,show(){hidden=null;}};
}
