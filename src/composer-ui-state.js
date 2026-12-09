// UI-only transitions; message routing and OAuth remain in the existing composer.
(() => {
 const KTW=window.KTW;
 function selectDestination({platform,nativePlatform,busy,reply,nativeMode}){
  if(busy||reply||nativeMode||!['kick','twitch'].includes(platform))return null;
  return {target:platform,collapsed:platform===nativePlatform,expanded:platform!==nativePlatform};
 }
 function view({collapsed,expanded,reply,connected,nativeMode,busy}){
  return {showBody:!collapsed&&!nativeMode,showEditor:!collapsed&&!nativeMode&&connected&&Boolean(expanded||reply),destinationLocked:!!(busy||reply||nativeMode)};
 }
 KTW.composerUI={selectDestination,view};
})();
