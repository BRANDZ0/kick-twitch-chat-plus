// UI-only transitions; message routing and OAuth remain in the existing composer.
(() => {
 const KTW=window.KTW;
 function selectDestination({platform,nativePlatform,busy,reply,nativeMode}){
  if(busy||reply||nativeMode||!['kick','twitch'].includes(platform))return null;
  // Explicit Twitch selection opens our emote-capable composer even on Twitch. Kick selection on Kick restores native controls.
  const collapsed=platform==='kick'&&nativePlatform==='kick';return {target:platform,collapsed,expanded:!collapsed};
 }
 function view({collapsed,expanded,reply,connected,nativeMode,busy}){
  return {showBody:!collapsed&&!nativeMode,showEditor:!collapsed&&!nativeMode&&connected&&Boolean(expanded||reply),destinationLocked:!!(busy||reply||nativeMode)};
 }
 KTW.composerUI={selectDestination,view};
})();
