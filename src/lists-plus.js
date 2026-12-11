import { CaptureQueue, openCaptureStorage, operationId, captureInput, parseCapture, likelyDuplicate } from "./capture.js";
import messages from "./translations/en.json";
import hebrewMessages from "./translations/he.json";
const translated = hass => (hass?.locale?.language || hass?.language || "").startsWith("he") ? { ...messages, ...hebrewMessages } : messages;
import { localize, haContext } from "@ha-plus/ui";
const t = (key, values) => localize(haContext(), translated(haContext()), key, values);

import { collectionStyles, collectionCreateButton, appFooter, el, icon, actionButton, iconButton, nativeTextField as textField, nativeForm, loadNativeComponents, applyPreferences, formatDateTime, formatNumber, showToast, panelHeader } from "@ha-plus/ui";

/* HA+ Lists: bundled, local, themed UI with no runtime dependencies. */
// Supplied ha-plus-lists-mono.svg, flattened for Home Assistant's icon API.
const LOGO_PATH = "M402.567383 25.999451C448.928314 25.999451 486.567505 63.638489 486.567505 109.999634V401.999084C486.567505 448.360291 448.928314 485.999329 402.567383 485.999329H110.567352C64.206429 485.999329 26.567226 448.360291 26.567226 401.999084V109.999634C26.567226 63.638489 64.206429 25.999451 110.567352 25.999451ZM256.567383 115.249817C178.885193 115.249817 115.817322 178.317688 115.817322 255.999329C115.817322 333.681091 178.885193 396.748962 256.567383 396.748962C334.249542 396.748962 397.317413 333.681091 397.317413 255.999329C397.317413 178.317688 334.249542 115.249817 256.567383 115.249817ZM270.665833 185.999756Q270.665833 200.077209 273.386261 207.716125Q276.697876 217.014648 286.928558 227.245117Q296.993622 237.310364 305.916382 240.487976Q313.078796 243.038513 326.567566 243.038513Q327.260132 243.038513 327.949356 243.100952Q328.63858 243.163391 329.317856 243.287537Q329.997131 243.411682 330.659882 243.596619Q331.322632 243.781555 331.96257 244.025146Q332.602509 244.268738 333.213333 244.568848Q333.824158 244.868958 334.40004 245.222778Q334.975922 245.576599 335.511337 245.980591Q336.046753 246.384583 336.536469 246.834534Q337.026215 247.284973 337.465607 247.7771Q337.904999 248.269226 338.289734 248.798706Q338.674469 249.328186 339.000916 249.889771Q339.327362 250.451355 339.592453 251.039612Q339.857544 251.627869 340.058594 252.237183Q340.259644 252.846497 340.394821 253.471008Q340.529999 254.09552 340.5979 254.729309Q340.665802 255.363098 340.665802 255.999878Q340.665802 256.636658 340.5979 257.270264Q340.529999 257.90387 340.394821 258.52832Q340.259644 259.152771 340.058594 259.762085Q339.857544 260.371399 339.592453 260.959656Q339.327362 261.547913 339.000916 262.109497Q338.674469 262.671082 338.289734 263.200562Q337.904999 263.730042 337.465607 264.22229Q337.026215 264.714539 336.536484 265.164734Q336.046753 265.614929 335.511337 266.018799Q334.975922 266.422668 334.400024 266.776184Q333.824158 267.13031 333.213333 267.43042Q332.602509 267.73053 331.96257 267.974304Q331.322632 268.218079 330.659882 268.402893Q329.997131 268.587708 329.317856 268.711975Q328.63858 268.836243 327.949356 268.898621Q327.260132 268.960999 326.567566 268.960999Q313.057953 268.960999 305.910858 271.506409Q297.004517 274.678406 286.928558 284.754456Q276.708313 294.974182 273.391327 304.288879Q270.665833 311.942322 270.665833 325.999695Q270.665924 326.636414 270.598007 327.270142Q270.53009 327.90387 270.394913 328.528381Q270.259735 329.152893 270.058655 329.762085Q269.857574 330.371277 269.59259 330.959534Q269.327606 331.547791 269.001083 332.109436Q268.674561 332.671082 268.289703 333.200134Q267.904938 333.730042 267.465561 334.222229Q267.026184 334.714417 266.536514 335.164734Q266.046844 335.615051 265.511429 336.01886Q264.976013 336.422668 264.400101 336.776428Q263.824188 337.130188 263.213409 337.430359Q262.602631 337.73053 261.962769 337.974304Q261.322906 338.218079 260.66008 338.402832Q259.997253 338.587585 259.317963 338.711792Q258.638672 338.835999 257.949448 338.898499Q257.260223 338.960999 256.567612 338.960999Q255.875 338.960999 255.18573 338.89856Q254.49646 338.836121 253.817139 338.711853Q253.137817 338.587585 252.475037 338.402832Q251.812256 338.218079 251.172394 337.974304Q250.532532 337.73053 249.921677 337.430359Q249.310822 337.130188 248.73497 336.776428Q248.159119 336.422668 247.623703 336.01886Q247.088287 335.615051 246.598541 335.164734Q246.108795 334.714417 245.669418 334.222229Q245.230042 333.730042 244.845261 333.200623Q244.46048 332.671204 244.133957 332.109497Q243.807434 331.547791 243.542419 330.959656Q243.277405 330.371521 243.076355 329.762207Q242.875305 329.152893 242.740219 328.528381Q242.605133 327.90387 242.537292 327.270142Q242.469452 326.636414 242.469391 325.999695Q242.469391 311.922302 239.748871 304.283264Q236.437347 294.984802 226.206726 284.754456Q216.141174 274.68927 207.21875 271.511658Q200.056488 268.960999 186.567657 268.960999Q185.875031 268.960999 185.185715 268.898621Q184.496399 268.836243 183.817154 268.711975Q183.137909 268.587708 182.475128 268.402893Q181.812347 268.218079 181.172409 267.974304Q180.532471 267.73053 179.921738 267.43042Q179.311005 267.13031 178.735123 266.776489Q178.159241 266.422668 177.623779 266.018799Q177.088318 265.614929 176.598663 265.164734Q176.109009 264.714539 175.669617 264.22229Q175.230225 263.730042 174.845413 263.200562Q174.460602 262.671082 174.134125 262.109497Q173.807648 261.547913 173.542572 260.959656Q173.277496 260.371399 173.076416 259.762085Q172.875336 259.152771 172.74025 258.52832Q172.605164 257.90387 172.537292 257.270264Q172.469421 256.636658 172.469421 255.999878Q172.469421 255.363098 172.537201 254.729309Q172.60498 254.09552 172.740158 253.471008Q172.875336 252.846497 173.076416 252.237183Q173.277496 251.627869 173.54248 251.039612Q173.807465 250.451355 174.133987 249.889771Q174.46051 249.328186 174.845291 248.798706Q175.230072 248.269226 175.669449 247.7771Q176.108826 247.284973 176.598526 246.834656Q177.088226 246.384338 177.623611 245.980469Q178.158997 245.576599 178.734863 245.222473Q179.310822 244.868958 179.9216 244.568848Q180.532379 244.268738 181.172302 244.024719Q181.812347 243.781311 182.475128 243.596436Q183.137909 243.41156 183.817154 243.287476Q184.496399 243.163391 185.185745 243.100891Q185.875092 243.038391 186.567657 243.038513L186.685516 243.038391Q200.108673 243.027283 207.224365 240.493103Q216.130524 237.32135 226.206635 227.245117Q236.426666 217.025635 239.743835 207.710571Q242.469391 200.056763 242.469391 185.999756Q242.469452 185.363098 242.537292 184.72934Q242.605133 184.095581 242.740219 183.471069Q242.875305 182.846558 243.076355 182.237213Q243.277405 181.627869 243.542419 181.039642Q243.807434 180.451416 244.133957 179.889893Q244.46048 179.328369 244.845261 178.798889Q245.230042 178.269409 245.669418 177.777283Q246.108795 177.285156 246.598618 176.834869Q247.08844 176.384583 247.623825 175.980591Q248.15921 175.576599 248.735016 175.2229Q249.310822 174.869202 249.921677 174.56897Q250.532532 174.268738 251.172394 174.025146Q251.812256 173.781555 252.475037 173.59668Q253.137817 173.411804 253.817139 173.287537Q254.49646 173.163269 255.18573 173.100922Q255.875 173.038574 256.567612 173.038574Q257.260223 173.038574 257.949448 173.100983Q258.638672 173.163391 259.317963 173.287598Q259.997253 173.411804 260.66008 173.59668Q261.322906 173.781555 261.962555 174.024963Q262.602631 174.268738 263.213409 174.568878Q263.824188 174.869019 264.400101 175.222809Q264.976013 175.576599 265.511429 175.980591Q266.046844 176.384583 266.536438 176.834595Q267.026184 177.285156 267.465561 177.777283Q267.904938 178.269409 268.289749 178.798889Q268.674561 179.328369 269.001083 179.889893Q269.327606 180.451416 269.59259 181.039642Q269.857574 181.627869 270.058655 182.237213Q270.259735 182.846558 270.394913 183.471069Q270.53009 184.095581 270.598007 184.72934Q270.665924 185.363098 270.665833 185.999756Z";
window.customIcons = window.customIcons || {};
window.customIcons["lists-plus"] = {
  getIcon: async (name) => name === "logo"
    ? { path: LOGO_PATH, viewBox: "0 0 513 512" }
    : undefined,
};

const listStyles = `${collectionStyles}
  .content { max-width: none; }
  .list-detail > section + section { border-block-start: 1px solid var(--divider-color); }
`;

function selectField(name, label, choices) {
  return {
    name,
    label,
    selector: { select: { mode: "dropdown", options: choices } },
  };
}

function options(choices) {
  return choices.map(([value, label]) => ({ value, label }));
}

function feature(list, bit) {
  return list.can_edit && !list.error && (list.features & bit) !== 0;
}

function metadataSchema(list, scope, people) {
  const schema = [
    { name: "group", label: scope === "list" ? t("list_group") : t("item_group"), selector: { text: {} } },
    { name: "tags", label: t("tags"), selector: { text: { multiple: true } } },
  ];
  if (scope === "item") {
    schema.push({
      name: "assignee",
      label: t("assigned_to"),
      selector: { entity: { domain: "person", include_entities: people.map((person) => person.id) } },
    });
  }
  for (const field of list.fields.filter((field) => field.scope === scope)) {
    let selector;
    switch (field.type) {
      case "number":
        selector = { number: { mode: "box", step: "any" } };
        break;
      case "area":
        selector = { area: {} };
        break;
      case "boolean":
        selector = { select: { mode: "dropdown", options: options([["unset", t("not_set")], ["true", t("yes")], ["false", t("no")]]) } };
        break;
      default:
        selector = { text: {} };
    }
    schema.push({ name: `property_${field.id}`, label: field.name, selector });
  }
  return schema;
}

function metadataFormData(metadata, list, scope) {
  const data = { group: metadata.group || "", tags: [...(metadata.tags || [])] };
  if (scope === "item" && metadata.assignee) data.assignee = metadata.assignee;
  for (const field of list.fields.filter((field) => field.scope === scope)) {
    const value = metadata.properties?.[field.id];
    if (value !== undefined) {
      data[`property_${field.id}`] = field.type === "boolean" ? String(value) : value;
    } else if (field.type === "boolean") {
      data[`property_${field.id}`] = "unset";
    }
  }
  return data;
}

function metadataFromForm(data, list, scope) {
  const result = { group: data.group || "", tags: data.tags || [], properties: {} };
  if (scope === "item") result.assignee = data.assignee || "";
  for (const field of list.fields.filter((field) => field.scope === scope)) {
    const value = data[`property_${field.id}`];
    if (value === undefined || value === null || value === "" || (field.type === "boolean" && value === "unset")) continue;
    result.properties[field.id] = field.type === "boolean" ? value === "true" : value;
  }
  return result;
}


class ListsView extends HTMLElement {
  _t(key, values) { return localize(this._hass, translated(this._hass), key, values); }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._filter = { search: "", tag: "", person: "" };
    this._epoch = 0;
  }

  set hass(value) {
    const previous = this._hass;
    this._hass = value;
    applyPreferences(this, value);
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) menu.hass = value;
    this.shadowRoot.querySelectorAll("ha-form").forEach((form) => { form.hass = value; });
    if (!this.isConnected) return;
    if (!previous) {
      this._connect();
      return;
    }
    const changed = Object.keys(value.states).some((id) => id.startsWith("todo.") && value.states[id] !== previous.states[id])
      || Object.keys(previous.states).some((id) => id.startsWith("todo.") && !value.states[id]);
    if (changed) this._refresh();
    else if (previous.locale !== value.locale && !this._editor && !this._busy && !this.shadowRoot.activeElement) this._render();
  }

  set narrow(value) { this._narrow = value; const menu = this.shadowRoot?.querySelector("ha-menu-button"); if (menu) menu.narrow = value; }
  setConfig(config) { this._config = config; }
  getCardSize() { return 6; }

  connectedCallback() {
    if (this._hass) this._connect();
  }

  _connect() {
    if (this._timer) return;
    this._loadComponents();
    this._refresh();
    // Providers can change items without changing the incomplete count.
    this._timer = setInterval(() => {
      if (!this.ownerDocument.hidden) this._refresh();
    }, 15000);
    const epoch = this._epoch;
    this._hass.connection?.subscribeEvents(() => this._refresh(), "lists_plus_updated").then((unsubscribe) => {
      if (epoch !== this._epoch || !this.isConnected) unsubscribe();
      else this._unsubscribe = unsubscribe;
    }).catch(() => {});
  }

  async _loadComponents() {
    const epoch = this._epoch;
    try {
      await loadNativeComponents(this);
      if (epoch !== this._epoch) return;
      this._componentsReady = true;
      this._uiError = "";
    } catch (error) {
      this._uiError = error.message;
    }
    if (!this._editor) this._render();
  }

  disconnectedCallback() {
    this._speech?.abort(); this._speech = null;
    this._epoch++;
    clearInterval(this._timer);
    this._timer = null;
    this._unsubscribe?.();
    this._unsubscribe = null;
  }

  async _refresh() {
    if (!this._hass || this._refreshing) return;
    this._refreshing = true;
    const epoch = this._epoch;
    try {
      const data = await this._hass.callWS({ type: "lists_plus/snapshot" });
      if (epoch !== this._epoch) return;
      this._data = data;
      if (this._pendingList) {
        const created = data.lists.find(list => list.name === this._pendingList.name && !this._pendingList.ids.has(list.id));
        if (created) {
          this._selected = created.id;
          this._pendingList = null;
        }
      }
      this._connectionError = "";
      const typing = this.shadowRoot.activeElement?.matches("ha-form,ha-input,ha-textfield");
      if (!this._editor && !this._busy && !typing) this._render();
    } catch (error) {
      this._connectionError = error.message || this._t("unable_to_reach_home_assistant_reconnect_and_try_again");
      if (!this._editor) this._render();
    } finally {
      this._refreshing = false;
    }
  }

  _setBusy(busy) {
    this._busy = busy;
    for (const control of this.shadowRoot.querySelectorAll("ha-button,mwc-button,ha-icon-button,ha-form,ha-checkbox,ha-input,ha-textfield,button,input,textarea,select")) {
      if (busy) {
        control._listsWasDisabled = control.disabled;
        control.disabled = true;
      } else {
        control.disabled = control._listsWasDisabled;
        delete control._listsWasDisabled;
      }
    }
    const dialog = this.shadowRoot.querySelector("ha-dialog");
    if (dialog) {
      dialog.preventScrimClose = busy;
      dialog.escapeKeyAction = busy ? "" : "close";
      dialog.scrimClickAction = busy ? "" : "close";
    }
  }

  async _run(list, action, payload, revision = list.revision) {
    if (this._busy) return;
    const status = this.shadowRoot.querySelector(".dialog [data-status]") || this.shadowRoot.querySelector("[data-status]");
    if (status) {
      status.hidden = false;
      status.setAttribute("alert-type", "info");
      status.textContent = this._t("saving");
    }
    this._setBusy(true);
    try {
      await this._hass.callWS({ type: "lists_plus/execute", entity_id: list.entity_id, action, payload, revision });
      this._editor = null;
      this._error = "";
      this._newItem = "";
      this._busy = false;
      while (this._refreshing) await new Promise((resolve) => setTimeout(resolve, 20));
      await this._refresh();
      this._render();
      showToast(this, "Changes saved");
    } catch (error) {
      this._setBusy(false);
      this._error = error.message || this._t("the_change_could_not_be_saved_try_again");
      if (this._editor && status) {
        status.setAttribute("alert-type", "error");
        status.textContent = this._error;
      } else this._render();
    }
  }

  async _loadCapture(editor) {
    let storage;
    try {
      storage = await openCaptureStorage();
      const queue = await CaptureQueue.load(storage, this._data.user_id);
      if (this._editor !== editor) return;
      editor.pending = queue.data.pending;
      this._render();
    } catch (error) {
      if (this._editor === editor) { this._error = error.message || this._t("capture_browser_lock"); this._render(); }
    } finally { storage?.close(); }
  }

  async _captureSave(list, summaries, resume = false, abandon = false) {
    if (this._busy) return;
    this._setBusy(true);
    try {
      if (!this._data.user_id) throw new Error(this._t("capture_browser_lock"));
      const storage = await openCaptureStorage();
      try {
        const queue = await CaptureQueue.load(storage, this._data.user_id);
        if (abandon) await queue.abandon(request => this._hass.callWS(request));
        if (!resume && !abandon) await queue.stage(list.id, summaries);
        await queue.flush(request => this._hass.callWS(request));
      } finally { storage.close(); }
      this._editor = null; this._error = ""; this._busy = false;
      await this._refresh(); this._render();
      showToast(this, this._t("capture_saved"));
    } catch (error) {
      this._error = error.message || this._t("capture_retry"); this._busy = false;
      this._render();
      if (this._editor?.type === "capture") this._loadCapture(this._editor);
    }
  }

  async _reminderSave(list, rule, existing) {
    if (this._busy) return;
    this._setBusy(true);
    try {
      await this._hass.callWS({ type: "lists_plus/reminder", list_id: list.id,
        rule_id: existing?.id || operationId(), revision: existing?.revision || 0, rule });
      this._editor = null; this._error = ""; this._busy = false;
      await this._refresh(); this._render();
    } catch (error) { this._busy = false; this._error = error.message; this._render(); }
  }

  async _createList(name) {
    if (this._busy) return;
    name = name?.trim();
    if (!name) {
      this._error = this._t("list_name_required");
      this._render();
      return;
    }
    this._setBusy(true);
    let flow;
    try {
      // Use HA's own authenticated Local To-do config flow and storage.
      flow = await this._hass.callApi("POST", "config/config_entries/flow", {
        handler: "local_todo", show_advanced_options: false,
      });
      if (flow.type !== "form" || flow.step_id !== "user") {
        throw new Error(this._t("list_creation_failed"));
      }
      flow = await this._hass.callApi("POST", `config/config_entries/flow/${flow.flow_id}`, {
        todo_list_name: name,
      });
      if (flow.type !== "create_entry") {
        const message = flow.reason === "already_configured" ? "list_already_exists" : "list_creation_failed";
        throw new Error(this._t(message));
      }
      this._pendingList = { name, ids: new Set(this._data.lists.map(list => list.id)) };
      this._editor = null;
      this._error = "";
      this._busy = false;
      await this._refresh();
      this._render();
      showToast(this, this._t("list_created"));
    } catch (error) {
      this._error = error.message || this._t("list_creation_failed");
      this._busy = false;
      this._render();
    } finally {
      if (flow?.type === "form" && flow.flow_id) {
        this._hass.callApi("DELETE", `config/config_entries/flow/${flow.flow_id}`).catch(() => {});
      }
    }
  }

  _open(editor, returnFocus = "settings") {
    if (this._busy) return;
    this._editor = editor;
    this._returnFocus = returnFocus;
    this._error = "";
    this._render();
    if (editor.type === "capture") this._loadCapture(editor);
  }

  _close() {
    if (this._busy) return;
    this._speech?.abort(); this._speech = null;
    this._editor = null;
    this._error = "";
    this._render();
    const control = [...this.shadowRoot.querySelectorAll("[data-focus]")].find((node) => node.dataset.focus === this._returnFocus);
    control?.focus();
  }

  _selectList(id, mobile = false) {
    if (this._busy || id === this._selected) return;
    this._selected = id;
    this._filter = { search: "", tag: "", person: "" };
    this._newItem = "";
    this._render();
    this.shadowRoot.querySelector(mobile ? "#list-navigation" : '.list-button[aria-current="page"]')?.focus();
  }

  set panel(value) {
    this._panel = value;
    const version = this.shadowRoot.querySelector("[data-version]");
    if (version) version.textContent = value?.config?.version ? `v${value.config.version}` : "";
  }

  _createButton(focus) {
    const control = collectionCreateButton(this._t("create_new_list"), () => this._open({ type: "create_list" }, focus), this._busy);
    control.dataset.focus = focus;
    return control;
  }

  _render() {
    const root = this.shadowRoot;
    const compact = Boolean(this._config);
    const frame = el("div", undefined, compact ? "compact" : "");
    const header = panelHeader("HA+ Lists", {
      hass: this._hass, narrow: this._narrow, domain: "lists_plus", iconUrl: "/lists_plus/icon.png",
      onRefresh: () => this._refresh(), refreshing: this._busy,
    });
    header.classList.add("toolbar");
    frame.append(header);
    const lists = (this._data?.lists || []).filter(list => !this._config?.entity || list.entity_id === this._config.entity);
    if (!lists.some(list => list.id === this._selected)) this._selected = lists[0]?.id;
    const canCreate = this._data?.admin && !this._config?.entity;
    const main = el("main", undefined, "ha-plus-collection-layout");
    const nav = el("nav", undefined, "ha-plus-collection-nav");
    nav.setAttribute("aria-label", this._t("to_do_lists"));
    const items = el("div", undefined, "ha-plus-collection-items");
    const groups = [...new Set(lists.map(list => list.metadata.group || ""))].sort();
    for (const group of groups) {
      if (group) items.append(el("h2", group));
      for (const list of lists.filter(list => (list.metadata.group || "") === group)) {
        const choose = el("button", undefined, "list-button ha-plus-collection-item");
        choose.type = "button";
        choose.disabled = this._busy;
        choose.setAttribute("aria-current", list.id === this._selected ? "page" : "false");
        choose.addEventListener("click", () => this._selectList(list.id));
        choose.append(icon("mdi:clipboard-list-outline"), el("span", list.name, "ha-plus-collection-name"));
        const count = list.items.filter(item => item.status !== "completed").length;
        const countLabel = el("span", list.error ? this._t("unavailable") : formatNumber(this._hass, count), "ha-plus-collection-count");
        countLabel.setAttribute("aria-label", list.error ? this._t("unavailable") : `${count} remaining`);
        choose.append(countLabel);
        items.append(choose);
      }
    }
    nav.append(items);
    if (canCreate) {
      const actions = el("div", undefined, "ha-plus-collection-create");
      actions.append(this._createButton("create-list"));
      nav.append(actions);
    }
    const body = el("div", undefined, "ha-plus-collection-body");
    const mobile = el("div", undefined, "ha-plus-collection-mobile");
    mobile.hidden = lists.length <= 1 && !canCreate;
    if (lists.length > 1) {
      const label = el("label", this._t("to_do_lists"));
      label.htmlFor = "list-navigation";
      const picker = el("select");
      picker.id = label.htmlFor;
      picker.disabled = this._busy;
      for (const group of groups) {
        const choices = group ? el("optgroup") : picker;
        if (group) choices.label = group;
        for (const list of lists.filter(list => (list.metadata.group || "") === group)) {
          const option = el("option", list.name);
          option.value = list.id;
          option.selected = list.id === this._selected;
          choices.append(option);
        }
        if (group) picker.append(choices);
      }
      picker.addEventListener("change", () => this._selectList(picker.value, true));
      mobile.append(label, picker);
    }
    if (canCreate) mobile.append(this._createButton("create-list-mobile"));
    body.append(mobile);
    const content = el("div");
    const message = this._error || this._connectionError || this._uiError || "";
    const status = el("ha-alert", message, "notice");
    status.setAttribute("alert-type", "error");
    status.setAttribute("role", "status");
    status.dataset.status = "";
    status.hidden = !message;
    content.append(status);
    if (this._uiError) content.append(actionButton(this._t("try_again"), () => this._loadComponents()));
    if (!this._componentsReady || !this._data) {
      content.append(el("p", this._t("loading_your_lists"), "empty"));
    } else if (!lists.length) {
      const empty = el("section");
      const description = el("div", undefined, "empty");
      description.append(el("h2", this._t("no_to_do_lists")), el("p", this._t("create_a_list_with_local_to_do_or_connect_another_to_do_provider")));
      const link = el("a", this._t("open_integrations"));
      link.href = "/config/integrations";
      description.append(link);
      empty.append(description);
      content.className = "content";
      content.append(empty);
    } else content.append(this._list(lists.find(list => list.id === this._selected)));
    body.append(content);
    if (!compact) body.append(appFooter({
      githubUrl: "https://github.com/zvikarp/ha-plus-lists",
      documentationUrl: "https://github.com/zvikarp/ha-plus-lists#readme",
      version: this._panel?.config?.version,
    }));
    main.append(nav, body);
    frame.append(main);
    root.replaceChildren(el("style", listStyles), frame);
    if (this._editor) root.append(this._dialog());
  }

  _list(list) {
    const content = el("section", undefined, "content");
    const card = el("div", undefined, "list-detail");
    const heading = el("div", undefined, "card-header");
    heading.append(el("h2", list.name));
    const filters = iconButton(this._t("filter_items"), "mdi:filter-variant", () => {
      this._showFilters = !this._showFilters;
      this._render();
    });
    filters.selected = Boolean(this._showFilters);
    const settings = iconButton(this._t("list_settings"), "mdi:pencil", () => this._open({ type: "list", list }), !list.can_edit);
    settings.dataset.focus = "settings";
    heading.append(filters, settings);
    card.append(heading);
    const annotations = el("div", undefined, "list-metadata");
    this._annotations(annotations, list.metadata, list, "list");
    if (annotations.childNodes.length) card.append(annotations);
    if (list.error || !list.can_edit) {
      const notice = el("ha-alert", list.error || this._t("you_have_read_only_access_to_this_list"), "notice");
      notice.setAttribute("alert-type", list.error ? "warning" : "info");
      card.append(notice);
    }
    if (this._showFilters) {
      const tagChoices = [...new Set(list.items.flatMap((item) => item.metadata.tags || []))]
        .sort().map((tag) => [`tag:${tag}`, tag]);
      const filterForm = nativeForm(this._hass, [
        { name: "search", label: this._t("search_items"), selector: { text: {} } },
        { name: "", type: "grid", schema: [
          selectField("tag", "Tag", options([["all", this._t("all_tags")], ...tagChoices])),
          selectField("person", "Assigned to", options([["all", this._t("anyone")], ["unassigned", this._t("unassigned")], ...this._data.people.map((person) => [person.id, person.name])])),
        ] },
      ], {
        search: this._filter.search,
        tag: this._filter.tag ? `tag:${this._filter.tag}` : "all",
        person: this._filter.person || "all",
      }, (data) => {
        this._filter = {
          search: data.search || "",
          tag: data.tag?.startsWith("tag:") ? data.tag.slice(4) : "",
          person: data.person === "all" ? "" : data.person || "",
        };
        this._renderItems(list);
      });
      const filterContainer = el("div", undefined, "filters");
      filterContainer.append(filterForm);
      card.append(filterContainer);
    }
    if (feature(list, 1)) {
      const form = el("form", undefined, "add");
      const input = textField(this._t("add_an_item"), this._newItem || "", (value) => { this._newItem = value; });
      input.maxLength = 1000;
      const add = () => {
        if (input.value?.trim()) this._run(list, "add_item", { summary: input.value.trim() });
      };
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          add();
        }
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        add();
      });
      form.append(input, iconButton(this._t("add_item"), "mdi:plus", add),
        iconButton(this._t("bulk_capture"), "mdi:playlist-plus", () => this._open({ type: "capture", list, raw: this._newItem || "" })));
      card.append(form);
    }
    if (this._data.reminders_version === 1) card.append(actionButton(this._t("reminders"), () => this._open({ type: "reminders", list })));
    const items = el("div", undefined, "items");
    card.append(items);
    content.append(card);
    this._renderItems(list, items);
    return content;
  }

  _renderItems(list, container = this.shadowRoot.querySelector(".items")) {
    if (!container) return;
    container.replaceChildren();
    const visible = list.items.filter((item) => {
      const metadata = item.metadata;
      const searchable = [item.summary, metadata.group, ...(metadata.tags || []), ...Object.values(metadata.properties || {})].join(" ").toLowerCase();
      return searchable.includes(this._filter.search.toLowerCase())
        && (!this._filter.tag || metadata.tags?.includes(this._filter.tag))
        && (!this._filter.person || (this._filter.person === "unassigned" ? !metadata.assignee : metadata.assignee === this._filter.person));
    });
    if (!visible.length) container.append(el("p", list.items.length ? this._t("no_items_match_your_filters") : this._t("no_items_yet"), "empty"));
    for (const completed of [false, true]) {
      const items = visible.filter((item) => (item.status === "completed") === completed);
      if (!items.length) continue;
      container.append(el("h3", completed ? this._t("completed") : this._t("to_do"), "section-title"));
      for (const group of [...new Set(items.map((item) => item.metadata.group || ""))].sort()) {
        if (group) container.append(el("h4", group, "group-title"));
        for (const item of items.filter((item) => (item.metadata.group || "") === group)) container.append(this._item(list, item));
      }
    }
  }

  _annotations(parent, metadata, list, scope) {
    const details = el("div", undefined, "metadata");
    for (const tag of metadata.tags || []) details.append(el("span", tag, "tag"));
    if (metadata.assignee) {
      const person = el("span");
      person.append(icon("mdi:account-outline"), el("span", this._data.people.find((item) => item.id === metadata.assignee)?.name || this._t("person_unavailable")));
      details.append(person);
    }
    for (const field of list.fields.filter((field) => field.scope === scope)) {
      const value = metadata.properties?.[field.id];
      if (value === undefined) continue;
      let display = String(value);
      if (field.type === "area") display = this._data.areas.find((area) => area.id === value)?.name || this._t("area_unavailable");
      if (field.type === "boolean") display = value ? this._t("yes") : this._t("no");
      details.append(el("span", `${field.name}: ${display}`));
    }
    if (details.childNodes.length) parent.append(details);
  }

  _item(list, item) {
    const row = el("div", undefined, `item${item.status === "completed" ? " completed" : ""}`);
    const check = el("ha-checkbox");
    check.checked = item.status === "completed";
    check.disabled = !feature(list, 4);
    check.ariaLabel = `${check.checked ? this._t("reopen") : this._t("complete")} ${item.summary}`;
    check.addEventListener("change", () => this._run(list, "complete_item", { uid: item.uid, completed: check.checked }));
    const open = () => this._open({ type: "item", list, item }, item.uid);
    const body = el("div", undefined, "item-body");
    const name = el("button", item.summary, "item-name");
    name.type = "button";
    name.disabled = !list.can_edit || Boolean(list.error);
    name.addEventListener("click", open);
    body.append(name);
    this._annotations(body, item.metadata, list, "item");
    if (item.due) body.append(el("div", this._t("due", { value1: formatDateTime(this._hass, item.due, { timeStyle: undefined }) }), "details"));
    if (item.description) body.append(el("div", item.description, "details"));
    const edit = iconButton(this._t("edit", { value1: item.summary }), "mdi:pencil", open, !list.can_edit || Boolean(list.error));
    edit.dataset.focus = item.uid;
    row.append(check, body, edit);
    return row;
  }

  _dialog() {
    const editor = this._editor;
    const list = editor.list;
    const dialog = el("ha-dialog", undefined, "dialog");
    const modern = "headerTitle" in dialog;
    const title = this._t({ capture: "bulk_capture", reminders: "reminders", reminder: "reminders", item: "item_details", list: "list_settings", field: "add_custom_field", confirm: "confirm_deletion", rename: "rename_item", create_list: "create_list" }[editor.type]);
    dialog.heading = title;
    dialog.headerTitle = title;
    dialog.setAttribute("header-title", title);
    dialog.open = true;
    dialog.addEventListener("closed", () => {
      if (this.shadowRoot.querySelector("ha-dialog") === dialog) this._close();
    });
    dialog.addEventListener("wa-request-close", (event) => {
      if (this._busy) event.preventDefault();
    });
    const body = el("div", undefined, "dialog-content");
    body.style.cssText = "display:block;max-width:100%;overflow-wrap:anywhere";
    const status = el("ha-alert", this._error || "");
    status.setAttribute("alert-type", "error");
    status.setAttribute("role", "status");
    status.dataset.status = "";
    status.hidden = !this._error;
    body.append(status);
    const form = el("form");
    let save;
    if (editor.type === "capture") {
      form.append(el("p", this._t("capture_hint")));
      const input = el("textarea"); input.value = editor.raw || ""; input.rows = 5; input.style.cssText = "box-sizing:border-box;width:100%;font:inherit;color:inherit;background:var(--card-background-color);border:1px solid var(--divider-color);padding:12px";
      input.setAttribute("aria-label", this._t("bulk_capture"));
      input.addEventListener("input", () => { editor.raw = input.value; editor.entries = null; });
      form.append(input);
      const suggestions = el("div");
      for (const value of list.suggestions || []) suggestions.append(actionButton(value.summary, () => {
        editor.raw = `${input.value.trim()}${input.value.trim() ? "\n" : ""}${captureInput(value.summary)}`; editor.entries = null; this._render();
      }));
      form.append(suggestions);
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (Recognition) form.append(actionButton(this._t("dictate_items"), () => {
        this._speech?.abort();
        const speech = new Recognition(); this._speech = speech; speech.lang = this._hass.locale?.language || navigator.language;
        speech.onresult = event => { if (this._editor !== editor) return; editor.raw = `${input.value.trim()}${input.value.trim() ? "\n" : ""}${event.results[0][0].transcript}`; editor.entries = null; this._render(); };
        speech.onerror = () => { this._error = this._t("dictation_unavailable"); this._render(); };
        try { speech.start(); } catch (_) { this._error = this._t("dictation_unavailable"); this._render(); }
      }));
      if (editor.entries) {
        form.append(el("p", this._t("capture_review")));
        editor.entries.forEach((entry, index) => {
          const row = el("div"); const check = el("input"); check.setAttribute("aria-label", entry.summary); check.type = "checkbox"; check.checked = entry.selected;
          check.addEventListener("change", () => { editor.entries[index].selected = check.checked; });
          const name = el("input"); name.value = entry.summary; name.required = true; name.maxLength = 2000; name.setAttribute("aria-label", this._t("item_name"));
          name.addEventListener("input", () => { entry.summary = name.value; });
          row.append(check, name);
          if (entry.duplicate) row.append(el("span", this._t("likely_duplicate")));
          form.append(row);
        });
      }
      if (editor.pending?.length) {
        for (const operation of editor.pending) {
          const name = this._data.lists.find(value => value.id === operation.list_id)?.name || operation.list_id;
          form.append(el("p", `${name} · ${operation.payload.summary}${operation.status ? ` · ${operation.status}` : ""}`));
        }
        form.append(el("p", this._t("capture_retry")), actionButton(this._t("resume_capture"), () => this._captureSave(list, [], true)));
        if (editor.pending[0].status) form.append(actionButton(this._t("abandon_capture_item"), () => {
          if (window.confirm(this._t("capture_abandon_confirm"))) this._captureSave(list, [], true, true);
        }));
      }
      save = () => {
        if (!editor.entries) {
          const values = parseCapture(input.value);
          if (!values.length || values.length > 100 || values.some(value => [...value].length > 1000)) { this._error = this._t("capture_limit"); this._render(); return; }
          editor.raw = input.value;
          editor.entries = values.map((summary, index) => {
            const duplicate = list.items.some(item => item.status !== "completed" && likelyDuplicate(summary, item.summary)) || values.slice(0,index).some(value => likelyDuplicate(summary,value));
            return { summary, duplicate, selected: !duplicate };
          });
          this._render(); return;
        }
        const selected = editor.entries.filter(entry => entry.selected).map(entry => entry.summary);
        if (!selected.length) { this._error = this._t("capture_select"); this._render(); return; }
        this._captureSave(list, selected);
      };
    } else if (editor.type === "reminders") {
      form.append(el("p", this._t("reminder_owned")));
      if (!this._data.admin) form.append(el("p", this._t("reminder_admin")));
      for (const rule of list.reminders || []) {
        const item = list.items.find(item => item.uid === rule.uid);
        form.append(actionButton(`${this._t(`reminder_${rule.kind}`)} · ${item?.summary || rule.zone_id || ""} · ${rule.due ? formatDateTime(this._hass, rule.due) : ""}`, () => this._open({ type: "reminder", list, rule }), !this._data.admin));
        if (rule.error) form.append(el("p", `${this._t("reminder_delivery_review")} ${rule.error}`));
      }
      if (this._data.admin) form.append(actionButton(this._t("add_reminder"), () => this._open({ type: "reminder", list })));
      save = () => this._close();
    } else if (editor.type === "reminder") {
      const existing = editor.rule;
      editor.ruleId ||= existing?.id || operationId();
      const draft = editor.draft ||= { kind: existing?.kind || "due", uid: existing?.uid || list.items[0]?.uid,
        due: existing?.due || new Date(Date.now() + 3600000).toISOString(),
        interval_days: existing?.interval_days || 1, repeat_minutes: existing?.repeat_minutes || 0,
        person_id: existing?.person_id, zone_id: existing?.zone_id,
        notify_service: existing?.notify_service || "persistent_notification.create", enabled: existing?.enabled ?? true };
      form.append(el("p", this._t("reminder_owned")));
      const picker = (label, value, choices, change) => {
        const wrapper = el("label", label); const select = el("select"); select.setAttribute("aria-label", label);
        const placeholder = el("option", this._t("choose_value")); placeholder.value = ""; select.append(placeholder);
        for (const [id,name] of choices) { const option = el("option", name); option.value = id; option.selected = id === value; select.append(option); }
        select.required = true;
        select.addEventListener("change", () => change(select.value)); wrapper.append(select); form.append(wrapper);
      };
      picker(this._t("reminder_type"), draft.kind, ["due","recurring","location"].map(kind => [kind,this._t(`reminder_${kind}`)]), value => { draft.kind = value; this._render(); });
      if (draft.kind === "location") {
        picker(this._t("person"), draft.person_id, this._data.people.map(value => [value.id,value.name]), value => { draft.person_id = value; });
        picker(this._t("zone"), draft.zone_id, (this._data.reminder_options?.zones || []).map(value => [value.id,value.name]), value => { draft.zone_id = value; });
        form.append(el("p", this._t("reminder_location_help")));
      } else {
        picker(this._t("item_name"), draft.uid, list.items.map(value => [value.uid,`${value.summary} · ${value.uid}`]), value => { draft.uid = value; });
        const date = el("input"); date.type = "datetime-local"; date.required = true;
        const local = new Date(draft.due); date.value = new Date(local.getTime() - local.getTimezoneOffset() * 60000).toISOString().slice(0,16);
        date.setAttribute("aria-label", this._t("reminder_date"));
        date.addEventListener("change", () => { if (date.value) draft.due = new Date(date.value).toISOString(); }); form.append(date);
        form.append(el("p", this._t("reminder_timezone")));
        if (draft.kind === "recurring") {
          const interval = el("input"); interval.type = "number"; interval.min = 1; interval.max = 365; interval.required = true; interval.value = draft.interval_days;
          interval.setAttribute("aria-label", this._t("recurrence_days")); interval.addEventListener("input", () => { draft.interval_days = Number(interval.value); }); form.append(el("label", this._t("recurrence_days")), interval, el("p", this._t("recurring_help")));
        }
        picker(this._t("repeat_until_complete"), String(draft.repeat_minutes), [0,15,30,60,1440].map(value => [String(value), value ? `${value} min` : this._t("reminder_once")]), value => { draft.repeat_minutes = Number(value); });
      }
      picker(this._t("notification_target"), draft.notify_service, (this._data.reminder_options?.notifications || []).map(value => [value,value]), value => { draft.notify_service = value; });
      const enabled = el("input"); enabled.type = "checkbox"; enabled.checked = draft.enabled;
      enabled.addEventListener("change", () => { draft.enabled = enabled.checked; }); const enabledLabel = el("label", this._t("reminder_enabled")); enabledLabel.append(enabled); form.append(enabledLabel);
      if (existing) form.append(actionButton(this._t("delete_reminder"), () => { if (window.confirm(this._t("delete_reminder"))) this._reminderSave(list, null, existing); }));
      save = () => {
        if (form.reportValidity && !form.reportValidity()) return;
        const rule = { kind: draft.kind, enabled: draft.enabled, notify_service: draft.notify_service };
        if (draft.kind === "location") Object.assign(rule, {person_id: draft.person_id, zone_id: draft.zone_id});
        else Object.assign(rule, {uid: draft.uid, due: draft.due, repeat_minutes: draft.repeat_minutes, ...(draft.kind === "recurring" ? {interval_days: draft.interval_days} : {})});
        this._reminderSave(list, rule, {id: editor.ruleId, revision: existing?.revision || 0});
      };
    } else if (editor.type === "create_list") {
      let name = editor.name || "";
      form.append(el("p", this._t("create_list_description")));
      form.append(nativeForm(this._hass, [{ name: "name", label: this._t("list_name"), required: true, selector: { text: {} } }], { name }, data => { editor.name = name = data.name; }));
      save = () => this._createList(name);
    } else if (editor.type === "item" || editor.type === "list") {
      const scope = editor.type;
      const metadata = scope === "item" ? editor.item.metadata : list.metadata;
      let draft = metadataFormData(metadata, list, scope);
      if (scope === "item") {
        form.append(el("p", editor.item.summary));
        if (feature(list, 4)) form.append(actionButton(this._t("rename"), () => this._open({ type: "rename", list, item: editor.item }, editor.item.uid)));
      }
      const fields = nativeForm(this._hass, metadataSchema(list, scope, this._data.people), draft, (data) => { draft = data; });
      fields.setAttribute("autofocus", "");
      form.append(fields);
      save = () => {
        const value = metadataFromForm(draft, list, scope);
        this._run(list, scope === "item" ? "set_item" : "set_list", scope === "item" ? { uid: editor.item.uid, metadata: value } : value);
      };
      if (scope === "list") {
        form.append(el("h3", this._t("custom_fields")), el("p", this._t("add_quantity_price_area_or_other_fields_to_items_or_the_list"), "muted"));
        for (const field of list.fields) {
          const row = el("div", undefined, "field-row");
          const description = el("div", undefined, "field-description");
          description.append(el("span", field.name), el("small", `${field.scope} · ${field.type}`));
          row.append(description);
          if (this._data.admin) row.append(iconButton(this._t("delete", { value1: field.name }), "mdi:delete", () => this._open({
            type: "confirm", list, action: "delete_field", payload: { id: field.id },
            message: this._t("delete_and_all_its_values_from_this_list_and_its_items", { value1: field.name }),
          })));
          form.append(row);
        }
        if (this._data.admin) form.append(actionButton(this._t("add_custom_field"), () => this._open({ type: "field", list })));
        form.append(el("p", this._t("save_your_changes_before_changing_field_definitions"), "muted"));
      } else if (feature(list, 2)) {
        form.append(actionButton(this._t("delete_item"), () => this._open({
          type: "confirm", list, action: "delete_item", payload: { uid: editor.item.uid },
          message: this._t("delete_from_the_original_home_assistant_list", { value1: editor.item.summary }),
        }, editor.item.uid), false, "danger"));
      }
    } else if (editor.type === "field") {
      let draft = { id: "", name: "", type: "text", scope: "item" };
      form.append(nativeForm(this._hass, [
        { name: "name", label: this._t("name"), required: true, selector: { text: {} } },
        { name: "id", label: this._t("id"), helper: this._t("lowercase_letters_numbers_and_underscores_such_as_quantity"), required: true, selector: { text: {} } },
        selectField("type", this._t("type"), options([["text", this._t("text")], ["number", this._t("number")], ["boolean", this._t("yes_no")], ["area", this._t("home_assistant_area")]])),
        selectField("scope", this._t("applies_to"), options([["item", this._t("each_item")], ["list", this._t("the_list")]])),
      ], draft, (data) => { draft = data; }));
      save = () => this._run(list, "add_field", draft);
    } else if (editor.type === "rename") {
      let draft = { summary: editor.item.summary };
      form.append(nativeForm(this._hass, [{ name: "summary", label: this._t("item_name"), required: true, selector: { text: {} } }], draft, (data) => { draft = data; }));
      save = () => this._run(list, "rename_item", { uid: editor.item.uid, summary: draft.summary });
    } else {
      form.append(el("p", editor.message));
      save = () => this._run(list, editor.action, editor.payload);
    }
    const submit = () => {
      if (this._busy) return;
      if (form.reportValidity && !form.reportValidity()) return;
      const invalid = [...form.querySelectorAll("ha-form")].some((fields) => fields.reportValidity && !fields.reportValidity());
      if (!invalid) save();
    };
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submit();
    });
    body.append(form);
    dialog.append(body);
    const cancel = actionButton(this._t("common.cancel"), () => this._close());
    const confirm = actionButton(editor.type === "capture" ? this._t(editor.entries ? "capture_save" : "capture_review_button") : editor.type === "reminders" ? this._t("common.close") : editor.type === "confirm" ? this._t("common.delete") : editor.type === "create_list" ? this._t("create_list") : this._t("common.save"), submit, this._busy, editor.type === "confirm" ? "danger" : "accent");
    if (modern) {
      const footer = el("div", undefined, "dialog-footer");
      footer.slot = "footer";
      footer.append(cancel, confirm);
      dialog.append(footer);
    } else {
      cancel.slot = "secondaryAction";
      confirm.slot = "primaryAction";
      dialog.append(cancel, confirm);
    }
    return dialog;
  }
}

customElements.define("lists-plus-panel", class extends ListsView {});
customElements.define("lists-plus-card", class extends ListsView {});
window.customCards = window.customCards || [];
window.customCards.push({ type: "lists-plus-card", name: "HA+ Lists", description: t("existing_to_do_lists_with_groups_tags_fields_and_assignments") });
