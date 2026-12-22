import {adultPlayAllowed} from './play-observer.mjs';
import {localSocial} from './profile-store.mjs';
import {readMedia} from './profile-media.mjs';
import {mountFriendsDrawer} from './friends-drawer.mjs?v=1';
const link=document.getElementById('friendsMenuLink');
if(link&&adultPlayAllowed()){link.hidden=false;link.style.removeProperty('display');mountFriendsDrawer(link,{allowed:adultPlayAllowed,read:localSocial,readAvatar:readMedia});}
