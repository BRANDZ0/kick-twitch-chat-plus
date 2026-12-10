// The merged chat pane. It overlays the native Kick message list inside the same
// chat column (Kick's list is a virtualized, absolutely-positioned stack, so
// interleaving rows into it directly is not stable). Kick's header, emote
// picker and message input stay untouched and usable.
(() => {
  const KTW = (window.KTW = window.KTW || {});

  class ChatPane {
    constructor({ onNativeModeChange, onAppearanceChange }) {
      this.onNativeModeChange = onNativeModeChange || (() => {});
      this.onAppearanceChange = onAppearanceChange || (() => {});
      this.native = false;
      this.following = true;
      this.portal = location.hostname === "www.twitch.tv";
      this.scrollIntentUntil = 0;
      this.seen = new Set();
      this.events = new KTW.chatEvents.EventMemory();
      this.seenQueue = [];
      this.maxRows = 350;
      this.hardMaxRows = 500;
      this.pendingRows = [];
      this.batchTimer = null;
      this.scrollFrame = null;
      this.disposed = false;
      this.badgeMap = {};
      this.root = this.build();
    }

    build() {
      const root = document.createElement("div");
      root.id = "ktw-pane";
      root.dataset.ktw = "1";

      const bar = document.createElement("div");
      bar.className = "ktw-bar";

      const kickStatus = document.createElement("span");
      kickStatus.className = "ktw-status";
      kickStatus.dataset.who = "kick";
      kickStatus.title = "Kick chat connection";
      kickStatus.appendChild(this.dot());
      kickStatus.appendChild(document.createTextNode("Kick"));
      bar.appendChild(kickStatus);

      const divider = document.createElement("span");
      divider.className = "ktw-bar-divider";
      divider.textContent = "+";
      bar.appendChild(divider);

      const twitchStatus = document.createElement("span");
      twitchStatus.className = "ktw-status";
      twitchStatus.dataset.who = "twitch";
      twitchStatus.title = "Twitch chat connection";
      twitchStatus.appendChild(this.dot());
      const icon = document.createElement("span");
      icon.className = "ktw-bar-twitch-icon";
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/></svg>';
      twitchStatus.appendChild(icon);
      const twitchLink = document.createElement("a");
      twitchLink.className = "ktw-channel";
      twitchLink.target = "_blank";
      twitchLink.rel = "noreferrer noopener";
      twitchLink.title = "Open this channel on Twitch";
      twitchLink.textContent = "twitch";
      twitchStatus.appendChild(twitchLink);
      this.twitchLink = twitchLink;
      bar.appendChild(twitchStatus);

      const spacer = document.createElement("span");
      spacer.className = "ktw-spacer";
      bar.appendChild(spacer);

      const settings = document.createElement("button");
      settings.type = "button";
      settings.className = "ktw-settings-btn";
      settings.title = "Chat display settings";
      settings.setAttribute("aria-label", "Chat display settings");
      settings.innerHTML =
        '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path fill="currentColor" d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Zm0 1.8a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6Z"/><path fill="currentColor" d="M10.6 2h2.8l.5 2.1c.5.2 1 .4 1.4.7l2-.8 1.4 2.4-1.6 1.5c.1.5.1 1.1 0 1.6l1.6 1.5-1.4 2.4-2-.8c-.4.3-.9.5-1.4.7l-.5 2.1h-2.8l-.5-2.1c-.5-.2-1-.4-1.4-.7l-2 .8-1.4-2.4 1.6-1.5a5.6 5.6 0 0 1 0-1.6L5.3 6.4l1.4-2.4 2 .8c.4-.3.9-.5 1.4-.7l.5-2.1Zm1.4 1.8-.3 1.4c-.8.2-1.5.5-2.1 1l-1.4-.5-.4.7 1.1 1c-.3.7-.4 1.4-.3 2.2l-1.2 1.1.4.7 1.5-.5c.5.5 1.2.9 1.9 1.1l.3 1.4h.8l.3-1.4c.8-.2 1.4-.6 1.9-1.1l1.5.5.4-.7-1.2-1.1c.1-.8 0-1.5-.3-2.2l1.1-1-.4-.7-1.4.5a5.4 5.4 0 0 0-2.1-1l-.3-1.4h-.8Z"/></svg>';
      const menu = document.createElement("div");
      menu.className = "ktw-menu";
      menu.hidden = true;
      menu.innerHTML = `
        <div class="ktw-menu-head">
          <span>Chat Display</span>
          <button type="button" class="ktw-menu-close" aria-label="Close settings">&times;</button>
        </div>
        <div class="ktw-menu-group">
          <label><span>Timestamps</span><input type="checkbox" data-setting="showTimestamps"></label>
          <label><span>Badges</span><input type="checkbox" data-setting="showBadges"></label>
          <label><span>Kick Badges</span><input type="checkbox" data-setting="kickBadges"></label>
        </div>
        <div class="ktw-menu-group">
          <label><span>Twitch Tint</span><input type="checkbox" data-setting="tintTwitch"></label>
          <label><span>Kick Tint</span><input type="checkbox" data-setting="tintKick"></label>
          <label><span>Color Bar</span><input type="checkbox" data-setting="colorBar"></label>
          <label><span>Kick Icon</span><input type="checkbox" data-setting="kickIcon"></label>
        </div>`;
      menu.querySelector(".ktw-menu-close").addEventListener("click", (event) => {
        event.stopPropagation();
        menu.hidden = true;
      });
      this.menu = menu;
      this.settingsButton = settings;
      settings.addEventListener("click", (event) => {
        event.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      menu.addEventListener("click", (event) => event.stopPropagation());
      menu.addEventListener("change", (event) => {
        const input = event.target.closest("input[data-setting]");
        if (!input) return;
        this.onAppearanceChange({ [input.dataset.setting]: input.checked });
      });
      this._docClick = () => {
        menu.hidden = true;
      };
      document.addEventListener("click", this._docClick);
      bar.appendChild(settings);
      bar.appendChild(menu);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "ktw-toggle";
      toggle.textContent = "Native";
      toggle.title = "Show the original site chat list";
      toggle.addEventListener("click", () => {
        this.setNativeMode(!this.native);
        this.onNativeModeChange(this.native);
      });
      this.toggle = toggle;
      bar.appendChild(toggle);

      const list = document.createElement("div");
      list.className = "ktw-list";
      list.setAttribute("role", "log");
      list.setAttribute("aria-live", "polite");
      list.setAttribute("aria-relevant", "additions");
      list.addEventListener("scroll", () => this.updateScrollState(), { passive: true });
      const intent = () => { this.scrollIntentUntil = performance.now() + 1200; };
      for (const event of ["touchmove","pointerdown","keydown"]) list.addEventListener(event, intent, {passive:true});
      list.addEventListener("wheel", (event) => {
        intent();
        if(event.deltaY<0&&list.scrollHeight>list.clientHeight){this.following=false;this.jump.hidden=false;}
      }, {passive:true});
      list.tabIndex = 0;
      this.list = list;

      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "ktw-jump";
      jump.hidden = true;
      jump.textContent = "Jump to latest";
      jump.addEventListener("click", () => this.scrollToBottom(true));
      this.jump = jump;

      root.appendChild(bar);
      root.appendChild(list);
      root.appendChild(jump);
      return root;
    }

    dot() {
      const dot = document.createElement("span");
      dot.className = "ktw-dot";
      return dot;
    }

    mount(host) {
      if (!host?.isConnected) return false;
      const parent = this.portal ? (document.fullscreenElement || document.body) : host;
      const moved = this.root.parentElement !== parent || this.host !== host;
      if (moved) {
        this.detach();
        this.host = host;
        if (!this.portal) {
          this.hostPosition = getComputedStyle(host).position === "static" ? host.style.position : null;
          if (this.hostPosition !== null) host.style.position = "relative";
        }
        parent.appendChild(this.root);
        if (this.portal) this.root.classList.add("ktw-viewport-portal");
        this.root.__ktw2?.mounted();
        this.resizeObserver = new ResizeObserver(() => {
          this.syncViewport();
          if (this.following) this.scrollToBottom(false);
        });
        this.resizeObserver.observe(host);
        this.resizeObserver.observe(this.list);
        this.viewportListener = (event) => {
          if (event.type === "scroll" && event.target !== document && event.target !== window && !event.target?.contains?.(this.host)) return;
          this.syncViewport();
        };
        window.addEventListener("resize", this.viewportListener);
        window.addEventListener("scroll", this.viewportListener, true);
        this.list.addEventListener("load", this._imageLoad = () => { if (this.following) this.scheduleScroll(); }, true);
        requestAnimationFrame(() => { if (this.following && this.root.isConnected) this.scrollToBottom(false); });
      }
      this.syncViewport();
      this.root.__ktw2?.syncNative();
      return this.root.isConnected;
    }

    syncViewport() {
      if (!this.portal || !this.host?.isConnected) return;
      const r = KTW.chatViewport(this.host);
      const shown = r.width >= 100 && r.height >= 60;
      this.root.hidden = !shown;
      KTW.syncNativeMessages?.(this,shown&&!this.native);
      if (!shown) return;
      const next = [r.left,r.top,r.width,this.native?30:r.height].map(Math.round).join(",");
      if (next === this.viewportKey) return;
      this.viewportKey = next;
      Object.assign(this.root.style,{left:Math.round(r.left)+"px",top:Math.round(r.top)+"px",width:Math.round(r.width)+"px",height:Math.round(this.native?30:r.height)+"px"});
      if (this.following) this.scrollToBottom(false);
    }

    detach() {
      if(this.portal)KTW.syncNativeMessages?.(this,false);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      if (this.viewportListener) {
        window.removeEventListener("resize",this.viewportListener);
        window.removeEventListener("scroll",this.viewportListener,true);
      }
      if (this._imageLoad) this.list.removeEventListener("load",this._imageLoad,true);
      this.viewportListener = null;
      this.viewportKey = null;
      if (this.scrollFrame !== null) cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = null;
      this.root.__ktw2?.detached();
      this.root.remove();
      if (this.host && this.hostPosition !== null && this.hostPosition !== undefined && this.host.style.position === "relative") this.host.style.position = this.hostPosition;
      this.host = null;
      this.hostPosition = null;
    }

    unmount() {
      this.disposed = true;
      this.cancelPending();
      this.detach();
      this.root.__ktw2?.dispose();
      if (this._docClick) document.removeEventListener("click", this._docClick);
      this._docClick = null;
    }

    get mounted() {
      return this.root.isConnected;
    }

    setChannel({ kickSlug, twitchSlug }) {
      if (this.twitchLink) {
        this.twitchLink.textContent = twitchSlug ? `#${twitchSlug}` : "not linked";
        if (twitchSlug) {
          this.twitchLink.href = `https://www.twitch.tv/${encodeURIComponent(twitchSlug)}`;
        } else {
          this.twitchLink.removeAttribute("href");
        }
      }
      const kick = this.root.querySelector('.ktw-status[data-who="kick"]');
      if (kick) kick.title = kickSlug ? `Kick chat: #${kickSlug}` : "Kick chat";
    }

    setStatus(who, state, detail) {
      const node = this.root.querySelector(`.ktw-status[data-who="${who}"]`);
      if (!node) return;
      const title = detail ? `${who}: ${state} — ${detail}` : `${who}: ${state}`;
      if (node.dataset.state !== state) node.dataset.state = state;
      if (node.title !== title) node.title = title;
    }

    setNativeMode(native) {
      this.native = Boolean(native);
      this.root.classList.toggle("ktw-native", this.native);
      this.toggle.textContent = this.native ? "Merged" : "Native";
      this.toggle.title = this.native
        ? "Show the merged Kick + Twitch list"
        : "Show the original site chat list";
      this.syncViewport();
      this.root.__ktw2?.nativeChanged();
      if (!this.native) this.scrollToBottom(false);
    }

    setAppearance({ showTimestamps, showBadges, tintTwitch, tintKick, colorBar, kickIcon, kickBadges }) {
      this.root.classList.toggle("ktw-no-ts", !showTimestamps);
      this.root.classList.toggle("ktw-no-badges", !showBadges);
      this.root.classList.toggle("ktw-tint-twitch", Boolean(tintTwitch));
      this.root.classList.toggle("ktw-tint-kick", Boolean(tintKick));
      this.root.classList.toggle("ktw-color-bar", colorBar !== false);
      this.root.classList.toggle("ktw-hide-kick-badges", kickBadges === false);
      this.root.classList.toggle("ktw-hide-kick-icon", kickIcon === false);
      const sync = (setting, value) => {
        const input = this.menu && this.menu.querySelector(`input[data-setting="${setting}"]`);
        if (input) input.checked = Boolean(value);
      };
      sync("showTimestamps", showTimestamps);
      sync("showBadges", showBadges);
      sync("tintTwitch", tintTwitch);
      sync("tintKick", tintKick);
      sync("colorBar", colorBar);
      sync("kickIcon", kickIcon);
      sync("kickBadges", kickBadges);
    }

    setBadgeMap(map) {
      KTW.setTwitchBadges(map);
    }

    isNearBottom() {
      const list = this.list;
      return list.scrollHeight - list.scrollTop - list.clientHeight < 48;
    }

    updateScrollState() {
      const near = this.isNearBottom();
      if (near) this.following = true;
      else if (performance.now() < this.scrollIntentUntil) this.following = false;
      this.jump.hidden = this.following;
    }

    scheduleScroll() {
      if (this.scrollFrame !== null || this.disposed) return;
      this.scrollFrame = requestAnimationFrame(() => {
        this.scrollFrame = null;
        if (this.following && this.root.isConnected) this.scrollToBottom(false);
      });
    }

    scrollToBottom(smooth) {
      const list = this.list;
      this.following = true;
      this.scrollIntentUntil = 0;
      list.scrollTop = list.scrollHeight;
      this.jump.hidden = true;
    }

    key(msg) {
      return `${msg.src}:${msg.id}`;
    }

    remember(key) {
      if (this.seen.has(key)) return false;
      this.seen.add(key);
      this.seenQueue.push(key);
      if (this.seenQueue.length > 4000) {
        const drop = this.seenQueue.splice(0, 1000);
        for (const old of drop) this.seen.delete(old);
      }
      return true;
    }

    cancelPending() {
      if (this.batchTimer !== null) clearTimeout(this.batchTimer);
      this.batchTimer = null;
      this.pendingRows.length = 0;
    }

    flushPending() {
      if (this.batchTimer !== null) clearTimeout(this.batchTimer);
      this.batchTimer = null;
      if (!this.pendingRows.length || this.disposed) return;
      const batch = this.pendingRows.splice(0);
      const stick = this.following;
      const fragment = document.createDocumentFragment();
      for (const {msg, settings} of batch) {
        if (this.events.blocks(msg)) continue;
        const row = KTW.buildMessageRow(msg, settings);
        row.__ktwMsg = msg;
        fragment.appendChild(row);
      }
      this.list.appendChild(fragment);
      this.trim();
      if (stick) this.scrollToBottom(false);
      else this.updateScrollState();
    }

    add(msg, settings) {
      if (this.disposed || this.events.blocks(msg) || (msg.id && !this.remember(this.key(msg)))) return;
      // Record messages immediately, but render at most once per 150ms.
      this.history.add(msg);
      this.pendingRows.push({msg, settings});
      if (this.pendingRows.length > this.maxRows) this.pendingRows.splice(0, this.pendingRows.length - this.maxRows);
      if (this.batchTimer === null) this.batchTimer = setTimeout(() => this.flushPending(), 150);
    }

    addMany(messages, settings) {
      this.flushPending();
      if (!messages.length) return;
      const stick = this.following;
      const fragment = document.createDocumentFragment();
      for (const msg of messages) {
        if (this.events.blocks(msg) || (msg.id && !this.remember(this.key(msg)))) continue;
        this.history.add(msg);
        const row = KTW.buildMessageRow(msg, settings);
        row.__ktwMsg = msg;
        fragment.appendChild(row);
      }
      this.list.appendChild(fragment);
      this.trim();
      if (stick) this.scrollToBottom(false);
      else this.updateScrollState();
    }

    addBackfill(messages, settings) {
      this.flushPending();
      if (!messages.length) return;
      const stick = this.following;
      let added = 0;
      for (const msg of messages) {
        if (this.events.blocks(msg) || (msg.id && !this.remember(this.key(msg)))) continue;
        this.history.add(msg);
        const row = KTW.buildMessageRow(msg, settings);
        row.__ktwMsg = msg;
        let before = null;
        for (const existing of this.list.children) {
          const other = existing.__ktwMsg;
          if (other && other.ts > msg.ts) {
            before = existing;
            break;
          }
        }
        if (before) this.list.insertBefore(row, before);
        else this.list.appendChild(row);
        added += 1;
      }
      if (!added) return;
      this.trim();
      if (stick) this.scrollToBottom(false);
      else this.updateScrollState();
    }

    handleEvent(entry,feed) {
      this.flushPending();
      if(!entry||!['kick','twitch'].includes(entry.src))return;
      const accepted=this.events.accept(entry,feed);
      this.recordModeration?.(entry,feed,accepted);
      if(!accepted){if(this.insightMode?.type==='mod')this.refreshInsights();return;}
      this.events.apply(entry);
      this.history.moderate(entry);
      if(entry.kind==='delete'){
        const row=this.list.querySelector('.ktw-row[data-src="'+entry.src+'"][data-msg-id="'+CSS.escape(String(entry.messageId))+'"]');
        // Only reveal individual messages already received in this pane; never fetch deleted text.
        if(row)row.replaceWith(this.deletedPlaceholder(entry));
        this.refreshInsights();
        this.root.__ktw2?.invalidateReply(entry);
        return;
      }
      if(entry.kind==='clear')this.clearSource(entry.src);
      if(entry.kind==='ban'||entry.kind==='timeout'){this.removeUser(entry.src,entry.user,entry.userId);for(const row of this.list.querySelectorAll('.ktw-row[data-src="'+entry.src+'"][data-deleted-id]'))if(!this.history.get(entry.src,row.dataset.deletedId))row.replaceWith(KTW.buildSystemRow({src:entry.src,kind:'delete',text:'Message deleted'}));}
      if(['clear','ban','timeout'].includes(entry.kind))this.root.__ktw2?.invalidateReply(entry);
      if(entry.text)this.system(entry);
      this.refreshInsights();
    }

    system(entry) {
      this.flushPending();
      const stick = this.following;
      this.list.appendChild(KTW.buildSystemRow(entry));
      this.trim();
      if (stick) this.scrollToBottom(false);
    }

    clearSource(src) {
      this.flushPending();
      for (const row of this.list.querySelectorAll(`.ktw-row[data-src="${src}"]`)) {
        row.remove();
      }
      this.updateScrollState();
    }

    removeMessage(src, id) {
      this.flushPending();
      if (!id) return;
      const row = this.list.querySelector(
        `.ktw-row[data-src="${src}"][data-msg-id="${CSS.escape(String(id))}"]`,
      );
      if (row) row.remove();
    }

    removeUser(src, user, userId) {
      this.flushPending();
      if (!user&&!userId) return;
      const wanted = String(user||'').toLowerCase();
      for (const row of this.list.querySelectorAll(`.ktw-row[data-src="${src}"]`)) {
        const u=row.__ktwMsg?.user;
        if(userId&&u?.id&&String(u.id)===String(userId)){row.remove();continue;}
        if(!wanted)continue;
        const link = row.querySelector(".ktw-user");
        if (!link) continue;
        const text = link.textContent.toLowerCase();
        const href = (link.getAttribute("href") || "").toLowerCase();
        if (text === wanted || href.endsWith("/" + wanted)) row.remove();
      }
    }

    refreshEmotes() {
      if (!KTW.renderMessageText) return;
      const stick = this.following;
      for (const row of this.list.querySelectorAll(".ktw-row[data-msg-id]")) {
        const msg = row.__ktwMsg;
        const text = row.querySelector(".ktw-text");
        if (!msg || !text) continue;
        text.textContent = "";
        text.appendChild(KTW.renderMessageText(msg));
      }
      if (stick) this.scrollToBottom(false);
    }

    reset() {
      this.cancelPending();
      this.following = true;
      this.list.textContent = "";
      this.seen.clear();
      this.events=new KTW.chatEvents.EventMemory();
      this.seenQueue.length = 0;
      this.jump.hidden = true;
    }

    trim() {
      const count = this.list.childElementCount;
      if (count <= this.maxRows || (!this.following && count <= this.hardMaxRows)) return;
      const removeCount = count - this.maxRows;
      const stick = this.following;
      const remove = Array.from(this.list.children).slice(0, removeCount);
      // Read geometry before DOM writes, and skip measurements while following live.
      const before = stick ? 0 : this.list.scrollTop;
      const removedHeight = stick ? 0 : remove.reduce((sum, row) => sum + row.getBoundingClientRect().height, 0);
      for (const row of remove) row.remove();
      if (!stick) this.list.scrollTop = Math.max(0, before - removedHeight);
    }
  }

  KTW.ChatPane = ChatPane;
})();
