(() => {
  "use strict";

  const config = window.TILE_AUTH_CONFIG || {};
  const byId = (id) => document.getElementById(id);
  const nodes = {
    unavailable: byId("accountUnavailable"), signedOut: byId("accountSignedOut"), signedIn: byId("accountSignedIn"),
    googleSignIn: byId("googleSignIn"), setupGoogleSignIn: byId("setupGoogleSignIn"), lightframeEmailToggle: byId("lightframeEmailToggle"), lightframeEmailForm: byId("lightframeEmailForm"),
    lightframeEmail: byId("lightframeEmailInput"), lightframePassword: byId("lightframePasswordInput"),
    lightframeSignIn: byId("lightframePasswordSignIn"), lightframeSignUp: byId("lightframePasswordSignUp"), lightframeEmailMessage: byId("lightframeEmailMessage"),
    forgotPassword: byId("lightframeForgotPassword"), recoveryForm: byId("accountRecoveryForm"), recoveryPassword: byId("accountRecoveryPassword"),
    recoveryConfirm: byId("accountRecoveryConfirm"), recoverySubmit: byId("accountRecoverySubmit"), recoveryMessage: byId("accountRecoveryMessage"),
    mfaChallengeForm: byId("accountMfaChallengeForm"), mfaChallengeCode: byId("accountMfaChallengeCode"),
    mfaChallengeSubmit: byId("accountMfaChallengeSubmit"), mfaChallengeMessage: byId("accountMfaChallengeMessage"),
    mfaChallengeSignOut: byId("accountMfaChallengeSignOut"), mfaStatus: byId("accountMfaStatus"), mfaMessage: byId("accountMfaMessage"),
    mfaEnroll: byId("accountMfaEnroll"), mfaEnrollPanel: byId("accountMfaEnrollPanel"), mfaQr: byId("accountMfaQr"),
    mfaSecret: byId("accountMfaSecret"), mfaEnrollForm: byId("accountMfaEnrollForm"), mfaEnrollCode: byId("accountMfaEnrollCode"),
    mfaEnrollSubmit: byId("accountMfaEnrollSubmit"), mfaEnrollCancel: byId("accountMfaEnrollCancel"),
    mfaUnenroll: byId("accountMfaUnenroll"), mfaUnenrollConfirm: byId("accountMfaUnenrollConfirm"),
    mfaUnenrollCancel: byId("accountMfaUnenrollCancel"), mfaUnenrollSubmit: byId("accountMfaUnenrollSubmit"),
    avatar: byId("accountAvatar"), displayName: byId("accountDisplayName"),
    email: byId("accountEmail"), message: byId("accountMessage"), backupStatus: byId("cloudBackupStatus"),
    backup: byId("backupCloudData"), restore: byId("restoreCloudData"), restorePanel: byId("restoreConfirmPanel"),
    restoreDescription: byId("restoreConfirmDescription"), cancelRestore: byId("cancelCloudRestore"),
    confirmRestore: byId("confirmCloudRestore"), signOut: byId("accountSignOut"), showDelete: byId("showDeleteAccount"),
    deletePanel: byId("deleteAccountPanel"), cancelDelete: byId("cancelDeleteAccount"), confirmDelete: byId("confirmDeleteAccount"),
    accountEntry: byId("accountSettingsToggle"), accountEntryStatus: byId("accountSettingsStatus"),
    googleStatus: byId("accountGoogleStatus"), emailStatus: byId("accountEmailStatus"),
    linkGoogle: byId("accountLinkGoogle"), linkEmail: byId("accountLinkEmail"), addPasswordForm: byId("accountAddPasswordForm"),
    newPassword: byId("accountNewPassword"), addPassword: byId("accountAddPassword"),
    methodsMessage: byId("accountMethodsMessage")
  };
  let client = null;
  let currentSession = null;
  let pendingRestore = null;
  let autoRestoreUserId = null;
  let recoveryMode = /(?:^|[&#?])type=recovery(?:&|$)/.test(window.location.hash + window.location.search);
  let authReady = false;
  let enrolledFactorId = null;
  let pendingFactorId = null;
  let renderSequence = 0;
  const sessionSubscribers = new Set();
  const AUTH_RETURN_KEY = "tile-auth-return-location";
  const AUTH_LINK_KEY = "tile-auth-link-google";
  const AUTH_START_KEY = "tile-auth-start-from-onboarding";
  const MAX_AUTH_RETURN_LENGTH = 20000;
  const CANONICAL_AUTH_ORIGIN = "https://tile0.vercel.app";

  function isConfigured() {
    return /^https:\/\/.+\.supabase\.co$/i.test(config.supabaseUrl || "")
      && typeof config.supabasePublishableKey === "string"
      && config.supabasePublishableKey.length > 20;
  }

  function loadSupabaseClient() {
    if (window.supabase?.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      // The package's own UMD build is already minified and has a stable hash,
      // unlike jsDelivr's generated .min.js, so the browser can verify it (SRI).
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.110.8/dist/umd/supabase.js";
      script.integrity = "sha256-kT+U2zOzlKl9NMBYNHAJBTrC2VNEWcCZDrCFlKEI0u4=";
      script.async = true;
      script.crossOrigin = "anonymous";
      script.addEventListener("load", resolve, { once: true });
      script.addEventListener("error", () => reject(new Error("계정 연결 모듈을 불러오지 못했습니다.")), { once: true });
      document.head.appendChild(script);
    });
  }

  function setHidden(element, hidden) { if (element) element.hidden = hidden; }
  function setMessage(message = "", tone = "") {
    if (!nodes.message) return;
    nodes.message.textContent = message;
    nodes.message.dataset.tone = tone;
  }
  function setEmailMessage(message = "", tone = "") {
    if (!nodes.lightframeEmailMessage) return;
    nodes.lightframeEmailMessage.textContent = message;
    nodes.lightframeEmailMessage.dataset.tone = tone;
  }
  function setMethodsMessage(message = "", tone = "") {
    if (!nodes.methodsMessage) return;
    nodes.methodsMessage.textContent = message;
    nodes.methodsMessage.dataset.tone = tone;
  }
  function setStartState(title, description, canCreate = false) {
    const panel = document.querySelector(".account-start-panel");
    const heading = byId("accountStartTitle");
    const detail = byId("accountStartDescription");
    const create = byId("accountChooseStart");
    if (heading) heading.textContent = title;
    if (detail) detail.textContent = description;
    setHidden(create, !canCreate);
    setHidden(panel, false);
  }

  async function autoRestoreEmptyTimetable(userId) {
    if (!client) return;
    if (window.TileApp?.hasLocalTimetable?.()) {
      autoRestoreUserId = userId;
      setHidden(document.querySelector(".account-start-panel"), true);
      return;
    }
    if (autoRestoreUserId === userId) return;
    autoRestoreUserId = userId;
    setStartState("계정 백업 확인 중", "저장된 시간표가 있으면 이 기기로 자동으로 불러옵니다.");
    try {
      const { data, error } = await client.from("tile_backups").select("payload").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      if (currentSession?.user?.id !== userId || window.TileApp?.hasLocalTimetable?.()) return;
      if (!data?.payload) {
        setStartState("저장된 시간표가 없습니다", "학교를 연결하거나 직접 시간표를 만들 수 있습니다.", true);
        return;
      }
      const values = data.payload.values;
      let hasSavedSchool = false;
      try { hasSavedSchool = Boolean(JSON.parse(values?.tile_user || "null")?.school?.name); }
      catch (_error) { /* Invalid backups are handled below. */ }
      if (!hasSavedSchool && values?.["tile-start-mode"] !== "manual") {
        setStartState("불러올 시간표가 없습니다", "백업에 학교 또는 직접 만든 시간표가 없습니다. 새 시간표를 만들 수 있습니다.", true);
        return;
      }
      setStartState("시간표를 불러오는 중", "계정 백업을 이 기기에 적용하고 있습니다.");
      if (typeof window.TileApp?.restoreAccountBackup !== "function") throw new Error("시간표 복원을 준비하지 못했습니다.");
      window.TileApp.restoreAccountBackup(data.payload);
      sessionStorage.removeItem(AUTH_START_KEY);
    } catch (error) {
      setStartState("시간표를 불러오지 못했습니다", "현재 데이터는 유지됩니다. 아래에서 백업을 확인하거나 다시 로그인해주세요.", true);
      setMessage(authErrorMessage(error, "계정 백업을 확인하지 못했습니다."), "error");
    }
  }
  function setBusy(button, busy) {
    if (!button) return;
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
  }
  function authErrorMessage(error, fallback) {
    const message = String(error?.message || "");
    if (error?.code === "email_address_not_authorized") {
      return "현재 이 주소로 인증 메일을 보낼 수 없습니다. 서비스 관리자에게 이메일 발송 설정을 확인해달라고 알려주세요.";
    }
    if (error?.code === "over_email_send_rate_limit") {
      return "인증 메일 발송 한도에 도달했습니다. 잠시 후 다시 시도하거나 서비스 관리자에게 알려주세요.";
    }
    if (/identity.already.exists|identity.already.linked|already.linked.to.another.user/i.test(`${error?.code || ""} ${message}`)) {
      return "이 Google 계정은 다른 Lightframe 계정에 연결되어 있습니다. 두 계정의 백업은 자동으로 합쳐지지 않습니다.";
    }
    if (/manual.link|identity.linking/i.test(`${error?.code || ""} ${message}`)) {
      return "계정 연결이 꺼져 있습니다. Supabase 인증 설정에서 수동 계정 연결을 켜주세요.";
    }
    if (/load failed|failed to fetch|network|fetcherror|networkerror/i.test(message)) {
      return "계정 서버에 연결할 수 없습니다. 잠시 후 다시 시도하거나 인터넷 연결을 확인해주세요.";
    }
    return message || fallback;
  }
  async function checkAccountServer() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    try {
      // An opaque response is sufficient here: this only prevents navigation
      // when the project hostname cannot be reached at all.
      await fetch(`${config.supabaseUrl}/auth/v1/health`, {
        mode: "no-cors", cache: "no-store", signal: controller.signal
      });
    } catch (_error) {
      throw new Error("계정 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      window.clearTimeout(timeout);
    }
  }
  function formatDate(value) {
    if (!value) return "백업 없음";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "확인할 수 없음";
    return new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
  }
  function getInitial(user) {
    const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "T";
    return String(name).trim().slice(0, 1).toUpperCase() || "T";
  }

  function currentReturnLocation() {
    return `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  function getAuthRedirectUrl() {
    // OAuth callbacks need a registered HTTPS origin. A file preview has no
    // usable origin, so complete authentication on Tile's production site.
    const canReturnToCurrentOrigin = window.location.protocol === "https:"
      && window.location.origin === CANONICAL_AUTH_ORIGIN;
    return canReturnToCurrentOrigin
      ? `${window.location.origin}${window.location.pathname}`
      : `${CANONICAL_AUTH_ORIGIN}/`;
  }

  function readAuthReturnLocation() {
    const value = sessionStorage.getItem(AUTH_RETURN_KEY);
    if (!value || value.length > MAX_AUTH_RETURN_LENGTH || !value.startsWith("/") || value.startsWith("//")) return "";
    try {
      const target = new URL(value, window.location.origin);
      return target.origin === window.location.origin
        ? `${target.pathname}${target.search}${target.hash}`
        : "";
    } catch (_error) {
      return "";
    }
  }

  function restoreAuthReturnLocation() {
    const target = readAuthReturnLocation();
    sessionStorage.removeItem(AUTH_RETURN_KEY);
    if (!target || target === currentReturnLocation()) return false;
    const returnUrl = new URL(target, window.location.origin);
    if (returnUrl.pathname === window.location.pathname
      && returnUrl.search === window.location.search
      && (!returnUrl.hash || returnUrl.hash === "#")) {
      window.history.replaceState(window.history.state, "", target);
      return false;
    }
    window.location.replace(target);
    return true;
  }

  const AUTH_ERROR_MESSAGES = {
    access_denied: "Google 로그인이 취소되었습니다. 다시 시도해주세요.",
    bad_oauth_state: "로그인 요청이 만료되었습니다. 처음부터 다시 시도해주세요.",
    bad_oauth_callback: "Google 로그인 응답을 확인하지 못했습니다. 다시 시도해주세요.",
    flow_state_expired: "로그인 요청이 만료되었습니다. 처음부터 다시 시도해주세요.",
    flow_state_not_found: "로그인 요청이 만료되었습니다. 처음부터 다시 시도해주세요.",
    otp_expired: "인증 링크가 만료되었습니다. 새 링크를 요청해주세요.",
    identity_already_exists: "이 Google 계정은 이미 다른 Tile 계정에 연결되어 있습니다.",
    provider_disabled: "지금은 Google 로그인을 사용할 수 없습니다. 잠시 후 다시 시도해주세요."
  };

  // URL의 error_description은 누구나 조작할 수 있으므로 화면에 그대로 보여주지 않습니다.
  function authErrorMessage(errorCode, description) {
    if (String(description || "").startsWith("Unable to exchange external code")) {
      return "Google 로그인 연결 설정에 문제가 있습니다. 잠시 후 다시 시도하거나 관리자에게 알려주세요.";
    }
    return AUTH_ERROR_MESSAGES[errorCode] || "인증을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.";
  }

  function consumeAuthError() {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.startsWith("#error=") ? url.hash.slice(1) : "");
    const errorCode = url.searchParams.get("error_code") || hashParams.get("error_code");
    if (!errorCode) return;
    const description = url.searchParams.get("error_description") || hashParams.get("error_description") || "";
    ["error", "error_code", "error_description", "sb"].forEach((key) => url.searchParams.delete(key));
    if (url.hash.startsWith("#error=")) url.hash = "";
    const returnLocation = readAuthReturnLocation();
    sessionStorage.removeItem(AUTH_RETURN_KEY);
    window.history.replaceState(null, "", returnLocation || `${url.pathname}${url.search}${url.hash}`);
    const wasLinking = sessionStorage.getItem(AUTH_LINK_KEY) === "1";
    sessionStorage.removeItem(AUTH_LINK_KEY);
    window.setTimeout(() => window.TileApp?.notify?.(
      wasLinking ? "Google 계정을 연결하지 못했습니다" : "Google 로그인을 완료하지 못했습니다",
      authErrorMessage(errorCode, description),
      { tone: "error" }
    ), 0);
  }

  async function refreshBackupStatus() {
    if (!client || !currentSession?.user) return;
    const { data, error } = await client.from("tile_backups").select("updated_at").eq("user_id", currentSession.user.id).maybeSingle();
    if (error) {
      if (nodes.backupStatus) nodes.backupStatus.textContent = "확인 실패";
      return;
    }
    if (nodes.backupStatus) nodes.backupStatus.textContent = formatDate(data?.updated_at);
  }

  async function renderSession(session) {
    const renderId = ++renderSequence;
    const previousUserId = currentSession?.user?.id;
    currentSession = session;
    if (previousUserId !== session?.user?.id) {
      pendingRestore = null;
      autoRestoreUserId = null;
      enrolledFactorId = null;
      pendingFactorId = null;
      nodes.mfaQr?.removeAttribute("src");
      if (nodes.mfaSecret) nodes.mfaSecret.textContent = "";
      if (nodes.mfaEnrollCode) nodes.mfaEnrollCode.value = "";
      if (nodes.mfaChallengeCode) nodes.mfaChallengeCode.value = "";
      setHidden(nodes.mfaEnrollPanel, true);
      setHidden(nodes.mfaUnenrollConfirm, true);
      setHidden(nodes.restorePanel, true);
      setMessage("");
    }
    setHidden(nodes.deletePanel, true);
    const user = session?.user;
    if (nodes.accountEntryStatus) {
      nodes.accountEntryStatus.textContent = user
        ? `${user.user_metadata?.full_name || user.user_metadata?.name || "로그인됨"} · 계정 관리`
        : "로그인 및 계정 관리";
    }
    authReady = false;
    setHidden(nodes.signedOut, Boolean(user) || recoveryMode);
    setHidden(nodes.signedIn, true);
    setHidden(nodes.recoveryForm, !user || !recoveryMode);
    setHidden(nodes.mfaChallengeForm, true);
    setMethodsMessage("");
    if (!user || recoveryMode) {
      sessionSubscribers.forEach((subscriber) => subscriber(null));
      return;
    }
    try {
      const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (renderId !== renderSequence) return;
      if (error) throw error;
      if (data.currentLevel === "aal1" && data.nextLevel === "aal2") {
        setHidden(nodes.mfaChallengeForm, false);
        sessionSubscribers.forEach((subscriber) => subscriber(null));
        return;
      }
    } catch (error) {
      if (renderId !== renderSequence) return;
      setHidden(nodes.mfaChallengeForm, false);
      nodes.mfaChallengeMessage.textContent = authErrorMessage(error, "2차 인증 상태를 확인하지 못했습니다. 다시 시도해 주세요.");
      sessionSubscribers.forEach((subscriber) => subscriber(null));
      return;
    }
    authReady = true;
    setHidden(nodes.signedIn, false);
    sessionSubscribers.forEach((subscriber) => subscriber(session));
    const name = user.user_metadata?.full_name || user.user_metadata?.name || "Lightframe. 사용자";
    if (nodes.avatar) nodes.avatar.textContent = getInitial(user);
    if (nodes.displayName) nodes.displayName.textContent = name;
    if (nodes.email) nodes.email.textContent = user.email || "Google 계정";
    await autoRestoreEmptyTimetable(user.id);
    if (sessionStorage.getItem(AUTH_START_KEY) === "1") {
      sessionStorage.removeItem(AUTH_START_KEY);
      if (byId("appSettingsModal")?.classList.contains("hidden")) openAccountSettings();
    }
    await renderLoginMethods(user.id);
    await renderMfaStatus();
    await refreshBackupStatus();
  }

  async function renderLoginMethods(userId) {
    const { data, error } = await client.auth.getUserIdentities();
    if (currentSession?.user?.id !== userId) return;
    if (error) return setMethodsMessage(authErrorMessage(error, "로그인 방법을 확인하지 못했습니다."), "error");
    const identities = data?.identities || [];
    const hasGoogle = identities.some((identity) => identity.provider === "google");
    const hasEmail = identities.some((identity) => identity.provider === "email");
    let passwordSetHere = false;
    try { passwordSetHere = localStorage.getItem(`tile-lightframe-password:${userId}`) === "1"; }
    catch (_error) { /* Storage may be unavailable in a private browser. */ }
    const canUseLightframe = hasEmail || passwordSetHere;
    if (nodes.googleStatus) nodes.googleStatus.textContent = hasGoogle ? "연결됨" : "연결하기";
    if (nodes.emailStatus) nodes.emailStatus.textContent = canUseLightframe ? "연결됨" : "비밀번호 설정";
    if (nodes.linkGoogle) {
      nodes.linkGoogle.disabled = hasGoogle;
      nodes.linkGoogle.dataset.linked = String(hasGoogle);
      nodes.linkGoogle.setAttribute("aria-label", hasGoogle ? "Google 연결됨" : "Google 연결하기");
      nodes.linkGoogle.title = hasGoogle ? "Google 연결됨" : "Google 연결하기";
    }
    if (nodes.linkEmail) {
      nodes.linkEmail.disabled = canUseLightframe;
      nodes.linkEmail.dataset.linked = String(canUseLightframe);
      const lightframeStatus = canUseLightframe ? "Lightframe 로그인 연결됨" : "Lightframe 로그인 비밀번호 설정";
      nodes.linkEmail.setAttribute("aria-label", lightframeStatus);
      nodes.linkEmail.title = lightframeStatus;
    }
    if (canUseLightframe) {
      setHidden(nodes.addPasswordForm, true);
      nodes.linkEmail?.setAttribute("aria-expanded", "false");
    }
    if (sessionStorage.getItem(AUTH_LINK_KEY) === "1") {
      sessionStorage.removeItem(AUTH_LINK_KEY);
      setMethodsMessage(hasGoogle ? "Google 계정을 연결했습니다. 두 방법으로 같은 Lightframe. 계정에 로그인할 수 있습니다." : "Google 연결을 확인하지 못했습니다. 다시 시도해주세요.", hasGoogle ? "success" : "error");
    }
  }

  async function linkGoogleIdentity() {
    if (!client || !currentSession?.user) return;
    if (window.location.origin !== CANONICAL_AUTH_ORIGIN) {
      return setMethodsMessage("계정 연결은 배포된 Tile에서 진행해주세요.", "error");
    }
    setBusy(nodes.linkGoogle, true);
    setMethodsMessage("Google 계정 선택 화면으로 이동합니다.");
    sessionStorage.setItem(AUTH_LINK_KEY, "1");
    try {
      const { error } = await client.auth.linkIdentity({ provider: "google", options: { redirectTo: getAuthRedirectUrl(), queryParams: { prompt: "select_account" } } });
      if (error) throw error;
    } catch (error) {
      sessionStorage.removeItem(AUTH_LINK_KEY);
      setMethodsMessage(authErrorMessage(error, "Google 계정을 연결하지 못했습니다."), "error");
    } finally { setBusy(nodes.linkGoogle, false); }
  }

  async function addEmailPassword(event) {
    event?.preventDefault();
    if (!client || !currentSession?.user) return;
    const password = String(nodes.newPassword?.value || "");
    if (password.length < 8) return setMethodsMessage("비밀번호는 8자 이상으로 입력해주세요.", "error");
    setBusy(nodes.addPassword, true);
    setMethodsMessage("Lightframe 로그인을 추가하고 있습니다.");
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      try { localStorage.setItem(`tile-lightframe-password:${currentSession.user.id}`, "1"); }
      catch (_error) { /* The current session can still show the result. */ }
      if (nodes.newPassword) nodes.newPassword.value = "";
      setHidden(nodes.addPasswordForm, true);
      nodes.linkEmail.disabled = true;
      nodes.linkEmail.dataset.linked = "true";
      if (nodes.emailStatus) nodes.emailStatus.textContent = "연결됨";
      nodes.linkEmail.setAttribute("aria-label", "Lightframe 로그인 연결됨");
      nodes.linkEmail.setAttribute("aria-expanded", "false");
      await renderLoginMethods(currentSession.user.id);
      setMethodsMessage("Lightframe 로그인이 연결됐습니다. 다음부터 같은 계정으로 로그인할 수 있습니다.", "success");
    } catch (error) {
      setMethodsMessage(authErrorMessage(error, "Lightframe 로그인을 추가하지 못했습니다."), "error");
    } finally { setBusy(nodes.addPassword, false); }
  }

  async function signInWithGoogle() {
    if (!client) {
      window.TileApp?.notify?.("계정 연결을 준비하고 있습니다", "잠시 후 다시 시도해주세요.");
      return;
    }
    if (nodes.googleSignIn?.disabled || nodes.setupGoogleSignIn?.disabled) return;
    setBusy(nodes.googleSignIn, true);
    setBusy(nodes.setupGoogleSignIn, true);
    try {
      await checkAccountServer();
      sessionStorage.setItem(AUTH_RETURN_KEY, currentReturnLocation());
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: getAuthRedirectUrl(), queryParams: { prompt: "select_account" } }
      });
      if (error) throw error;
    } catch (error) {
      sessionStorage.removeItem(AUTH_RETURN_KEY);
      window.TileApp?.notify?.("Google 로그인에 실패했습니다", authErrorMessage(error, "잠시 후 다시 시도해주세요."), { tone: "error" });
    } finally {
      setBusy(nodes.googleSignIn, false);
      setBusy(nodes.setupGoogleSignIn, false);
    }
  }

  function getEmailCredentials() {
    const email = String(nodes.lightframeEmail?.value || "").trim();
    const password = String(nodes.lightframePassword?.value || "");
    if (!email || !password) {
      setEmailMessage("이메일과 비밀번호를 입력해주세요.", "error");
      return null;
    }
    return { email, password };
  }

  async function signInWithLightframeAccount(event) {
    event?.preventDefault();
    if (!client) return;
    const credentials = getEmailCredentials();
    if (!credentials) return;
    setBusy(nodes.lightframeSignIn, true);
    setEmailMessage("Lightframe. 계정에 로그인하고 있습니다.");
    try {
      const { error } = await client.auth.signInWithPassword(credentials);
      if (error) throw error;
      setEmailMessage("");
    } catch (error) {
      setEmailMessage(authErrorMessage(error, "로그인하지 못했습니다. 다시 시도해주세요."), "error");
    } finally { setBusy(nodes.lightframeSignIn, false); }
  }

  async function signUpWithLightframeAccount() {
    if (!client) return;
    const credentials = getEmailCredentials();
    if (!credentials) return;
    if (credentials.password.length < 8) return setEmailMessage("비밀번호는 8자 이상으로 입력해주세요.", "error");
    setBusy(nodes.lightframeSignUp, true);
    setEmailMessage("Lightframe. 계정을 만들고 있습니다.");
    try {
    const { data, error } = await client.auth.signUp({
      ...credentials,
      options: { emailRedirectTo: getAuthRedirectUrl(), data: { full_name: "Lightframe. 사용자" } }
    });
    if (error) throw error;
    if (!data.session) {
      // Supabase can return an obfuscated user for an existing account.
      // A successful signUp response does not prove that an email was sent.
      setEmailMessage("가입 요청을 처리했습니다. 새 주소라면 인증 메일과 스팸함을 확인하세요. 이전에 Google로 로그인했다면 메일이 오지 않을 수 있습니다. 아래 Google로 로그인한 뒤 계정 연결에서 Lightframe 로그인을 추가하세요.");
      return;
    }
    setEmailMessage("");
    } catch (error) {
      setEmailMessage(authErrorMessage(error, "계정을 만들지 못했습니다. 다시 시도해주세요."), "error");
    } finally { setBusy(nodes.lightframeSignUp, false); }
  }

  async function sendPasswordReset() {
    if (!client) return;
    const email = String(nodes.lightframeEmail?.value || "").trim();
    if (!email || !nodes.lightframeEmail?.checkValidity()) {
      nodes.lightframeEmail?.focus();
      return setEmailMessage("재설정 메일을 받을 이메일 주소를 입력해 주세요.", "error");
    }
    setBusy(nodes.forgotPassword, true);
    setEmailMessage("재설정 메일을 요청하고 있습니다.");
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: getAuthRedirectUrl() });
      if (error) throw error;
      setEmailMessage("해당 주소에 계정이 있다면 비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.", "success");
    } catch (error) {
      setEmailMessage(authErrorMessage(error, "재설정 메일을 요청하지 못했습니다. 다시 시도해 주세요."), "error");
    } finally { setBusy(nodes.forgotPassword, false); }
  }

  async function finishPasswordRecovery(event) {
    event?.preventDefault();
    if (!client || !recoveryMode || !currentSession?.user) return;
    const password = String(nodes.recoveryPassword?.value || "");
    if (password.length < 8 || password !== nodes.recoveryConfirm?.value) {
      nodes.recoveryMessage.textContent = "8자 이상인 같은 비밀번호를 두 번 입력해 주세요.";
      return;
    }
    setBusy(nodes.recoverySubmit, true);
    nodes.recoveryMessage.textContent = "비밀번호를 변경하고 있습니다.";
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      nodes.recoveryPassword.value = "";
      nodes.recoveryConfirm.value = "";
      recoveryMode = false;
      await renderSession(currentSession);
      setMethodsMessage("비밀번호가 변경됐습니다.", "success");
    } catch (error) {
      nodes.recoveryMessage.textContent = authErrorMessage(error, "비밀번호를 변경하지 못했습니다. 다시 시도해 주세요.");
    } finally { setBusy(nodes.recoverySubmit, false); }
  }

  async function renderMfaStatus() {
    if (!client || !currentSession?.user || !authReady) return;
    const { data, error } = await client.auth.mfa.listFactors();
    if (error) {
      nodes.mfaStatus.textContent = "확인 실패";
      nodes.mfaMessage.textContent = authErrorMessage(error, "2차 인증 상태를 확인하지 못했습니다.");
      return;
    }
    enrolledFactorId = data.totp?.find((factor) => factor.status === "verified")?.id || null;
    nodes.mfaStatus.textContent = enrolledFactorId ? "연결됨" : "사용 안 함";
    setHidden(nodes.mfaEnroll, Boolean(enrolledFactorId));
    setHidden(nodes.mfaUnenroll, !enrolledFactorId);
  }

  async function beginMfaEnrollment() {
    if (!client || !authReady || enrolledFactorId) return;
    setBusy(nodes.mfaEnroll, true);
    nodes.mfaMessage.textContent = "인증 앱 연결을 준비하고 있습니다.";
    try {
      const { data, error } = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "Tile" });
      if (error) throw error;
      if (!data?.id || !/^data:image\/svg\+xml(?:;[^,]*)?,/i.test(data.totp?.qr_code || "")) throw new Error("QR 코드를 불러오지 못했습니다.");
      pendingFactorId = data.id;
      nodes.mfaQr.src = data.totp.qr_code;
      nodes.mfaSecret.textContent = data.totp.secret || "";
      setHidden(nodes.mfaEnrollPanel, false);
      nodes.mfaMessage.textContent = "인증 앱에 등록한 뒤 코드를 입력해 주세요.";
    } catch (error) {
      nodes.mfaMessage.textContent = authErrorMessage(error, "인증 앱 연결을 시작하지 못했습니다.");
    } finally { setBusy(nodes.mfaEnroll, false); }
  }

  async function verifyMfaEnrollment(event) {
    event?.preventDefault();
    if (!client || !pendingFactorId) return;
    const code = String(nodes.mfaEnrollCode?.value || "").trim();
    if (!/^[0-9]{6}$/.test(code)) return;
    setBusy(nodes.mfaEnrollSubmit, true);
    try {
      const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId: pendingFactorId });
      if (challengeError) throw challengeError;
      const { error } = await client.auth.mfa.verify({ factorId: pendingFactorId, challengeId: challenge.id, code });
      if (error) throw error;
      pendingFactorId = null;
      nodes.mfaEnrollCode.value = "";
      nodes.mfaQr.removeAttribute("src");
      nodes.mfaSecret.textContent = "";
      setHidden(nodes.mfaEnrollPanel, true);
      nodes.mfaMessage.textContent = "2차 인증이 연결됐습니다. 다음 로그인부터 인증 앱 코드가 필요합니다.";
      await renderMfaStatus();
    } catch (error) {
      nodes.mfaMessage.textContent = authErrorMessage(error, "인증 코드를 확인하지 못했습니다. 새 코드를 입력해 주세요.");
    } finally { setBusy(nodes.mfaEnrollSubmit, false); }
  }

  async function cancelMfaEnrollment() {
    if (!pendingFactorId || !client) return;
    try {
      const { error } = await client.auth.mfa.unenroll({ factorId: pendingFactorId });
      if (error) throw error;
      pendingFactorId = null;
      nodes.mfaQr.removeAttribute("src");
      nodes.mfaSecret.textContent = "";
      setHidden(nodes.mfaEnrollPanel, true);
      nodes.mfaMessage.textContent = "설정을 취소했습니다.";
    } catch (error) {
      nodes.mfaMessage.textContent = authErrorMessage(error, "설정을 취소하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  async function verifyMfaChallenge(event) {
    event?.preventDefault();
    if (!client || !currentSession?.user) return;
    const code = String(nodes.mfaChallengeCode?.value || "").trim();
    if (!/^[0-9]{6}$/.test(code)) return;
    setBusy(nodes.mfaChallengeSubmit, true);
    nodes.mfaChallengeMessage.textContent = "인증 코드를 확인하고 있습니다.";
    try {
      const { data: factors, error: listError } = await client.auth.mfa.listFactors();
      if (listError) throw listError;
      const factorId = factors.totp?.find((factor) => factor.status === "verified")?.id;
      if (!factorId) throw new Error("등록된 인증 앱을 찾지 못했습니다.");
      const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      const { error } = await client.auth.mfa.verify({ factorId, challengeId: challenge.id, code });
      if (error) throw error;
      nodes.mfaChallengeCode.value = "";
      nodes.mfaChallengeMessage.textContent = "";
      const { data: sessionData } = await client.auth.getSession();
      await renderSession(sessionData.session);
    } catch (error) {
      nodes.mfaChallengeMessage.textContent = authErrorMessage(error, "인증 코드가 맞지 않습니다. 새 코드를 입력해 주세요.");
    } finally { setBusy(nodes.mfaChallengeSubmit, false); }
  }

  async function removeMfaFactor() {
    if (!client || !authReady || !enrolledFactorId) return;
    setBusy(nodes.mfaUnenrollSubmit, true);
    try {
      const { error } = await client.auth.mfa.unenroll({ factorId: enrolledFactorId });
      if (error) throw error;
      enrolledFactorId = null;
      setHidden(nodes.mfaUnenrollConfirm, true);
      nodes.mfaMessage.textContent = "2차 인증을 해제했습니다.";
      await renderMfaStatus();
    } catch (error) {
      nodes.mfaMessage.textContent = authErrorMessage(error, "2차 인증을 해제하지 못했습니다.");
    } finally { setBusy(nodes.mfaUnenrollSubmit, false); }
  }

  async function backupCurrentData() {
    if (!client || !currentSession?.user) return;
    try {
    const payload = window.TileApp?.createAccountBackup?.();
    if (!payload) return setMessage("백업할 Tile 데이터를 준비하지 못했습니다.", "error");
    setBusy(nodes.backup, true);
    setMessage("현재 데이터를 안전하게 백업하고 있습니다.");
    const updatedAt = new Date().toISOString();
    const { error } = await client.from("tile_backups").upsert({ user_id: currentSession.user.id, payload, updated_at: updatedAt }, { onConflict: "user_id" });
    if (error) throw error;
    if (nodes.backupStatus) nodes.backupStatus.textContent = formatDate(updatedAt);
    setMessage("현재 시간표를 Lightframe. 계정에 안전하게 백업했습니다.", "success");
    window.TileApp?.notify?.("계정 백업 완료", "다른 기기에서는 계정 설정의 백업 불러오기를 사용하세요.");
    } catch (error) {
      setMessage(error?.message || "백업하지 못했습니다. 다시 시도해주세요.", "error");
    } finally { setBusy(nodes.backup, false); }
  }

  async function prepareRestore() {
    if (!client || !currentSession?.user) return;
    const userId = currentSession.user.id;
    pendingRestore = null;
    setHidden(nodes.restorePanel, true);
    setBusy(nodes.restore, true);
    setMessage("클라우드 백업을 확인하고 있습니다.");
    try {
    const { data, error } = await client.from("tile_backups").select("payload, updated_at").eq("user_id", currentSession.user.id).maybeSingle();
    if (error) throw error;
    if (currentSession?.user?.id !== userId) return;
    if (!data?.payload) return setMessage("이 계정에 저장된 Tile 백업이 없습니다. 이 기기의 시간표는 그대로 유지됩니다.");
    pendingRestore = data.payload;
    const summary = data.payload.summary || {};
    const classroom = summary.grade && summary.classNum ? ` · ${summary.grade}학년 ${summary.classNum}반` : "";
    if (nodes.restoreDescription) {
      nodes.restoreDescription.textContent = `${formatDate(data.updated_at)} 백업 · ${summary.schoolName || "학교 미설정"}${classroom}. 현재 데이터는 되돌리기용으로 보관합니다.`;
    }
    setHidden(nodes.restorePanel, false);
    setMessage("적용할 백업 내용을 확인해주세요.");
    } catch (error) {
      setMessage(error?.message || "백업을 불러오지 못했습니다. 다시 시도해주세요.", "error");
    } finally { setBusy(nodes.restore, false); }
  }

  function confirmRestore() {
    if (!pendingRestore) return;
    setBusy(nodes.confirmRestore, true);
    try { window.TileApp?.restoreAccountBackup?.(pendingRestore); }
    catch (error) {
      setBusy(nodes.confirmRestore, false);
      setMessage(error instanceof Error ? error.message : "백업 복원에 실패했습니다.", "error");
    }
  }

  async function signOut() {
    if (!client) return;
    setBusy(nodes.signOut, true);
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    } catch (error) {
      setMessage(error?.message || "로그아웃하지 못했습니다. 다시 시도해주세요.", "error");
    } finally { setBusy(nodes.signOut, false); }
  }

  async function deleteAccount() {
    if (!authReady || !currentSession?.access_token) return;
    setBusy(nodes.confirmDelete, true);
    setMessage("계정과 클라우드 백업을 삭제하고 있습니다.");
    try {
      const response = await fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${currentSession.access_token}` } });
      const body = await response.json().catch(() => ({}));
      if (response.status === 403) throw new Error("계정을 삭제하려면 먼저 인증 앱 코드로 2차 인증을 완료해 주세요.");
      if (!response.ok) throw new Error(body.error || "계정을 삭제하지 못했습니다.");
      await client.auth.signOut({ scope: "local" });
      setHidden(nodes.deletePanel, true);
      window.TileApp?.notify?.("Lightframe. 계정을 삭제했습니다", "이 기기에 저장된 시간표는 유지됩니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "계정 삭제에 실패했습니다.", "error");
    } finally { setBusy(nodes.confirmDelete, false); }
  }

  function openAccountSettings() {
    if (currentSession?.user && authReady) void autoRestoreEmptyTimetable(currentSession.user.id);
    byId("appSettingsToggle")?.click();
    window.setTimeout(() => {
      const accountTab = document.querySelector('[data-settings-target="accountSettings"]');
      accountTab?.click();
    }, 100);
  }

  function beginStartSignIn() {
    sessionStorage.setItem(AUTH_START_KEY, "1");
    openAccountSettings();
  }

  function bindEvents() {
    nodes.accountEntry?.addEventListener("click", openAccountSettings);
    byId("accountContinue")?.addEventListener("click", () => byId("closeAppSettings")?.click());
    byId("accountChooseStart")?.addEventListener("click", () => window.TileApp?.openStartChoicesFromAccount?.());
    nodes.googleSignIn?.addEventListener("click", signInWithGoogle);
    nodes.setupGoogleSignIn?.addEventListener("click", signInWithGoogle);
    nodes.lightframeEmailToggle?.addEventListener("click", () => {
      const isOpen = !nodes.lightframeEmailForm?.hidden;
      setHidden(nodes.lightframeEmailForm, isOpen);
      nodes.lightframeEmailToggle?.setAttribute("aria-expanded", String(!isOpen));
      if (!isOpen) window.setTimeout(() => nodes.lightframeEmail?.focus(), 0);
    });
    nodes.lightframeEmailForm?.addEventListener("submit", signInWithLightframeAccount);
    nodes.lightframeSignUp?.addEventListener("click", signUpWithLightframeAccount);
    nodes.forgotPassword?.addEventListener("click", sendPasswordReset);
    nodes.recoveryForm?.addEventListener("submit", finishPasswordRecovery);
    nodes.mfaChallengeForm?.addEventListener("submit", verifyMfaChallenge);
    nodes.mfaChallengeSignOut?.addEventListener("click", async () => {
      setBusy(nodes.mfaChallengeSignOut, true);
      try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
      } catch (error) {
        nodes.mfaChallengeMessage.textContent = authErrorMessage(error, "로그아웃하지 못했습니다.");
      } finally { setBusy(nodes.mfaChallengeSignOut, false); }
    });
    nodes.mfaEnroll?.addEventListener("click", beginMfaEnrollment);
    nodes.mfaEnrollForm?.addEventListener("submit", verifyMfaEnrollment);
    nodes.mfaEnrollCancel?.addEventListener("click", cancelMfaEnrollment);
    nodes.mfaUnenroll?.addEventListener("click", () => setHidden(nodes.mfaUnenrollConfirm, false));
    nodes.mfaUnenrollCancel?.addEventListener("click", () => setHidden(nodes.mfaUnenrollConfirm, true));
    nodes.mfaUnenrollSubmit?.addEventListener("click", removeMfaFactor);
    nodes.backup?.addEventListener("click", backupCurrentData);
    nodes.restore?.addEventListener("click", prepareRestore);
    nodes.cancelRestore?.addEventListener("click", () => { pendingRestore = null; setHidden(nodes.restorePanel, true); setMessage(""); });
    nodes.confirmRestore?.addEventListener("click", confirmRestore);
    nodes.linkGoogle?.addEventListener("click", linkGoogleIdentity);
    nodes.linkEmail?.addEventListener("click", () => {
      if (!nodes.addPasswordForm || nodes.linkEmail?.disabled) return;
      const opening = nodes.addPasswordForm.hidden;
      setHidden(nodes.addPasswordForm, !opening);
      nodes.linkEmail.setAttribute("aria-expanded", String(opening));
      if (opening) nodes.newPassword?.focus();
    });
    nodes.addPasswordForm?.addEventListener("submit", addEmailPassword);
    nodes.signOut?.addEventListener("click", signOut);
    nodes.showDelete?.addEventListener("click", () => setHidden(nodes.deletePanel, false));
    nodes.cancelDelete?.addEventListener("click", () => setHidden(nodes.deletePanel, true));
    nodes.confirmDelete?.addEventListener("click", deleteAccount);
  }

  window.TileAuth = {
    getClient: () => client,
    getSession: () => authReady ? currentSession : null,
    onSessionChange(subscriber) {
      if (typeof subscriber !== "function") return () => {};
      sessionSubscribers.add(subscriber);
      subscriber(authReady ? currentSession : null);
      return () => sessionSubscribers.delete(subscriber);
    },
    openAccountSettings,
    beginStartSignIn,
  };

  async function init() {
    bindEvents();
    consumeAuthError();
    if (!isConfigured()) {
      setHidden(nodes.unavailable, false);
      setHidden(nodes.signedOut, true);
      setHidden(nodes.signedIn, true);
      return;
    }
    setHidden(nodes.unavailable, true);
    await loadSupabaseClient();
    if (!window.supabase?.createClient) throw new Error("계정 연결 모듈을 초기화하지 못했습니다.");
    client = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") recoveryMode = true;
      window.setTimeout(() => {
        void renderSession(session);
        if (event === "PASSWORD_RECOVERY") openAccountSettings();
      }, 0);
    });
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (data.session && restoreAuthReturnLocation()) return;
    await renderSession(data.session);
  }

  init().catch((error) => {
    console.error("Tile account initialization failed", error);
    setHidden(nodes.unavailable, false);
    if (nodes.unavailable) {
      nodes.unavailable.querySelector("strong").textContent = "계정 연결 실패";
      nodes.unavailable.querySelector("span").textContent = error.message || "잠시 후 다시 시도해주세요.";
    }
  });
})();
