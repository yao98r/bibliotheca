(() => {
  const version = '2026-11-21';
  let pending;

  function prompt(profile, api, clearSession) {
    const dialog = document.createElement('dialog');
    dialog.id = 'tianyan-terms';
    dialog.setAttribute('aria-labelledby', 'terms-heading');
    dialog.setAttribute('aria-describedby', 'terms-restriction');
    dialog.innerHTML = `
      <style>
        #tianyan-terms {box-sizing:border-box;width:min(32rem,calc(100% - 2rem));max-height:86vh;overflow:auto;margin:auto;padding:clamp(1.25rem,5vw,2rem);border:1px solid #beaa8b;border-radius:12px;background:#fffaf0;color:#30271d;font:1rem/1.7 system-ui,sans-serif;text-align:left}
        #tianyan-terms::backdrop {background:rgba(30,25,18,.66)}
        #tianyan-terms h2 {margin:0 0 .65em;color:#372b20;font-size:1.4rem;line-height:1.4}
        #tianyan-terms p {margin:.6em 0;color:inherit}
        #tianyan-terms a {color:#784327;text-decoration:underline}
        #tianyan-terms .terms-actions {display:flex;flex-wrap:wrap;gap:.6rem;margin-top:1.2rem}
        #tianyan-terms button {margin:0;padding:.6em 1em;border:1px solid #795036;border-radius:5px;background:#fffaf0;color:#56351e;font:inherit;cursor:pointer}
        #tianyan-terms button:first-child {background:#674027;color:white}
        #tianyan-terms button:disabled {opacity:.6;cursor:wait}
        #tianyan-terms [role=status] {color:#842b1c}
      </style>
      <h2 id="terms-heading" tabindex="-1">示範帳號禁止下載館藏</h2>
      <p id="terms-restriction">這些書籍由管理者自行購買。受邀帳號僅供站內體驗，即使看得到下載按鈕，也禁止下載、另存或轉傳書籍、題本與解答。</p>
      <p>站方指定的千問（Qwen）模型作業帳號，僅供管理者在作品授權或法律允許的範圍內自用。</p>
      <p><a href="./terms.html#notice" target="_blank" rel="noopener noreferrer">閱讀公告與服務條款全文</a> · <a href="./privacy.html" target="_blank" rel="noopener noreferrer">隱私權政策</a></p>
      <p>同意後，書庫會記錄帳號、本版條款及同意時間。同一帳號只需確認一次。</p>
      <div class="terms-actions">
        <button type="button" data-choice="accept">同意服務條款並繼續</button>
        <button type="button" data-choice="decline">不同意並登出</button>
      </div>
      <p role="status" aria-live="polite"></p>`;
    const accept = dialog.querySelector('[data-choice=accept]');
    const decline = dialog.querySelector('[data-choice=decline]');
    const status = dialog.querySelector('[role=status]');
    const previousFocus = document.activeElement;
    const background = [];
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => event.preventDefault());
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      for (const element of document.body.children) {
        if (element !== dialog && !element.hidden) {
          background.push(element);
          element.hidden = true;
        }
      }
      dialog.setAttribute('open', '');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
    }
    dialog.querySelector('h2').focus();

    return new Promise(resolve => {
      async function submit(agree) {
        if (accept.disabled) return;
        accept.disabled = decline.disabled = true;
        status.textContent = agree ? '正在儲存同意紀錄…' : '正在登出…';
        try {
          if (!agree) {
            await api('/api/logout', {csrf: profile.csrf});
            clearSession();
            location.replace('./');
            return;
          }
          const result = await api('/api/terms/accept', {version, accepted: true, csrf: profile.csrf});
          if (result.termsAccepted !== true || result.termsVersion !== version) {
            throw Error('尚未確認同意紀錄，請重試。');
          }
          for (const element of background) element.hidden = false;
          dialog.remove();
          previousFocus?.focus();
          resolve();
        } catch (error) {
          if (error.status === 401) {
            clearSession();
            location.replace('./');
            return;
          }
          status.textContent = agree ? '同意紀錄尚未確認，請再按一次同意。' : '登出未完成，請再按一次登出。';
          accept.disabled = decline.disabled = false;
        }
      }
      accept.onclick = () => submit(true);
      decline.onclick = () => submit(false);
    });
  }

  window.TianyanTerms = {
    async confirm(profile, api, clearSession) {
      if (profile.termsAccepted === true) return profile;
      if (profile.termsAccepted !== false || profile.termsVersion !== version) {
        throw Error('無法確認目前的服務條款版本，請重新整理頁面。');
      }
      if (pending && pending.csrf !== profile.csrf) throw Error('登入狀態已變更，請重新整理頁面。');
      if (!pending) pending = {csrf: profile.csrf, review: prompt(profile, api, clearSession)};
      await pending.review;
      pending = null;
      return {...profile, termsAccepted: true};
    }
  };
})();
