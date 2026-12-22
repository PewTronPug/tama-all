const link=document.getElementById('friendsMenuLink');
const route=window.TamaKidsRoute;
if(link&&route&&!route.locked&&!route.redirect){link.hidden=false;link.style.removeProperty('display');}
