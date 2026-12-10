(() => {
  // src/capture.js
  function captureInput(summary) {
    return /[\n\r,;"]/u.test(summary) || /^(?:[-*•]\s+|\d+[.)]\s+)/u.test(summary) ? `"${summary.replaceAll('"', '""')}"` : summary;
  }
  function parseCapture(text) {
    const values = [];
    let buffer = "", quoted = false, fieldQuoted = false;
    const add = () => {
      let value = buffer.trim();
      if (!fieldQuoted) value = value.replace(/^(?:[-*•]\s+|\d+[.)]\s+)(?:\[[ xX]\]\s*)?/u, "").trim();
      if (value) values.push(value);
      buffer = "";
      fieldQuoted = false;
    };
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (char === '"' && quoted) {
        if (text[index + 1] === '"') {
          buffer += '"';
          index++;
        } else quoted = false;
      } else if (char === '"' && !buffer.trim()) {
        quoted = true;
        fieldQuoted = true;
      } else if (!quoted && "\n\r,;".includes(char)) add();
      else buffer += char;
    }
    if (quoted) buffer = `"${buffer}`;
    add();
    return values;
  }
  var key = (value) => value.toLowerCase().trim().replace(/\s+/gu, " ");
  function likelyDuplicate(first, second) {
    const a = [...key(first)], b = [...key(second)];
    if (a.join("") === b.join("")) return true;
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      if (++edits > 1) return false;
      if (a.length >= b.length) i++;
      if (b.length >= a.length) j++;
    }
    return edits + a.length - i + b.length - j <= 1;
  }
  async function openCaptureStorage() {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("ha-plus-lists-capture", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("queues");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return {
      close: () => database.close(),
      read: (key2) => new Promise((resolve, reject) => {
        const request = database.transaction("queues").objectStore("queues").get(key2);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
      }),
      compareAndSet: (key2, expected, value) => new Promise((resolve, reject) => {
        const transaction = database.transaction("queues", "readwrite");
        const store = transaction.objectStore("queues");
        const request = store.get(key2);
        let conflict = false;
        request.onsuccess = () => {
          if ((request.result ?? null) !== expected) {
            conflict = true;
            transaction.abort();
          } else store.put(value, key2);
        };
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(conflict ? new Error("Another capture changed. Resume the saved capture before retrying.") : transaction.error);
        transaction.onerror = () => reject(transaction.error);
      })
    };
  }
  function operationId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, "0")).join("");
  }
  var CaptureQueue = class _CaptureQueue {
    static async load(storage, account) {
      const key2 = `ha-plus-capture-${account}`;
      return new _CaptureQueue(storage, key2, await storage.read(key2));
    }
    constructor(storage, key2, saved) {
      this.storage = storage;
      this.key = key2;
      this.saved = saved;
      this.data = saved ? JSON.parse(saved) : { client: `capture_${operationId()}`, sequence: 0, pending: [] };
      if (!this.data.client || !Number.isInteger(this.data.sequence) || !Array.isArray(this.data.pending)) throw new Error("Saved capture data needs recovery");
    }
    async persist(data) {
      const value = JSON.stringify(data);
      await this.storage.compareAndSet(this.key, this.saved, value);
      this.saved = value;
      this.data = data;
    }
    async stage(listId, summaries) {
      if (this.data.pending.length) throw new Error("Review or resume the saved capture first");
      if (!summaries.length || summaries.length > 100 || summaries.some((value) => !value.trim() || [...value].length > 1e3)) throw new Error("Review 1\u2013100 items, with 1\u20131000 characters per item.");
      const data = structuredClone(this.data);
      for (const summary of summaries) data.pending.push({ client_id: data.client, sequence: ++data.sequence, list_id: listId, action: "add_item", payload: { summary: summary.trim() } });
      await this.persist(data);
    }
    async flush(send) {
      while (this.data.pending.length) {
        const operation = this.data.pending[0];
        if (operation.status) throw new Error("Review the uncertain item before continuing");
        const result = await send({ ...operation, type: "lists_plus/sync" });
        const data = structuredClone(this.data);
        if (["applied", "abandoned", "retired"].includes(result.status)) data.pending.shift();
        else if (["conflict", "uncertain"].includes(result.status)) data.pending[0].status = result.status;
        else throw new Error("Unexpected capture receipt. Retry the saved capture.");
        await this.persist(data);
      }
    }
    async abandon(send) {
      const operation = this.data.pending[0];
      if (!operation) return;
      const { status, ...request } = operation;
      const result = await send({ ...request, type: "lists_plus/sync", abandon: true });
      if (!["applied", "abandoned", "retired"].includes(result.status)) throw new Error("The saved item still needs review");
      const data = structuredClone(this.data);
      data.pending.shift();
      await this.persist(data);
    }
  };

  // src/translations/en.json
  var en_default = {
    list_group: "List group",
    item_group: "Item group",
    tags: "Tags",
    assigned_to: "Assigned to",
    not_set: "Not set",
    yes: "Yes",
    no: "No",
    unable_to_reach_home_assistant_reconnect_and_try_again: "Unable to reach Home Assistant. Reconnect and try again.",
    saving: "Saving\u2026",
    the_change_could_not_be_saved_try_again: "The change could not be saved. Try again.",
    "common.refresh": "Refresh",
    try_again: "Try again",
    loading_your_lists: "Loading your lists\u2026",
    no_to_do_lists: "No to-do lists",
    create_a_list_with_local_to_do_or_connect_another_to_do_provider: "Create a list with Local to-do, or connect another to-do provider.",
    open_integrations: "Open integrations",
    to_do_lists: "To-do lists",
    unavailable: "Unavailable",
    filter_items: "Filter items",
    list_settings: "List settings",
    you_have_read_only_access_to_this_list: "You have read-only access to this list.",
    search_items: "Search items",
    all_tags: "All tags",
    anyone: "Anyone",
    unassigned: "Unassigned",
    add_an_item: "Add an item",
    add_item: "Add item",
    no_items_match_your_filters: "No items match your filters.",
    no_items_yet: "No items yet.",
    completed: "Completed",
    to_do: "To do",
    person_unavailable: "Person unavailable",
    area_unavailable: "Area unavailable",
    reopen: "Reopen",
    complete: "Complete",
    due: "Due: {value1}",
    edit: "Edit {value1}",
    rename: "Rename",
    custom_fields: "Custom fields",
    add_quantity_price_area_or_other_fields_to_items_or_the_list: "Add quantity, price, area or other fields to items or the list.",
    delete: "Delete {value1}",
    delete_and_all_its_values_from_this_list_and_its_items: "Delete \u201C{value1}\u201D and all its values from this list and its items?",
    add_custom_field: "Add custom field",
    save_your_changes_before_changing_field_definitions: "Save your changes before changing field definitions.",
    delete_item: "Delete item",
    delete_from_the_original_home_assistant_list: "Delete \u201C{value1}\u201D from the original Home Assistant list?",
    name: "Name",
    id: "ID",
    lowercase_letters_numbers_and_underscores_such_as_quantity: "Lowercase letters, numbers and underscores, such as quantity.",
    text: "Text",
    number: "Number",
    home_assistant_area: "Home Assistant area",
    each_item: "Each item",
    the_list: "The list",
    item_name: "Item name",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.save": "Save",
    existing_to_do_lists_with_groups_tags_fields_and_assignments: "Existing to-do lists with groups, tags, fields and assignments",
    integration_settings: "Integration settings",
    item_details: "Item details",
    confirm_deletion: "Confirm deletion",
    rename_item: "Rename item",
    type: "Type",
    yes_no: "Yes / No",
    applies_to: "Applies to",
    create_list: "Create list",
    list_name: "List name",
    create_list_description: "Create a Home Assistant Local To-do list. It will also be available in Home Assistant\u2019s To-do lists.",
    list_name_required: "Enter a list name.",
    list_already_exists: "A local list with this name already exists.",
    list_creation_failed: "The list could not be created. Try again.",
    list_created: "List created",
    create_new_list: "Create New List",
    bulk_capture: "Bulk capture",
    capture_hint: "Paste or dictate items separated by new lines, commas, or semicolons. You can edit each item during review.",
    capture_review: "Review items. Likely duplicates start unchecked.",
    capture_review_button: "Review items",
    capture_save: "Save selected items",
    capture_limit: "Review 1\u2013100 items, with 1\u20131000 characters per item.",
    capture_select: "Select at least one item.",
    likely_duplicate: "Likely duplicate",
    capture_saved: "Items saved",
    capture_retry: "Saved capture is waiting. Resume to retry safely. If an item needs review, inspect the list before abandoning its receipt and continuing.",
    capture_browser_lock: "Enable browser storage to save and resume bulk captures.",
    resume_capture: "Resume saved capture",
    abandon_capture_item: "Abandon reviewed item and continue",
    capture_abandon_confirm: "Check whether this item already exists in the list. Abandoning its receipt keeps any provider change and continues with the remaining items.",
    dictate_items: "Dictate items",
    dictation_unavailable: "Dictation is unavailable. Use keyboard dictation or paste your items.",
    reminders: "Reminders",
    reminder_owned: "Home Assistant schedules and delivers reminders. Completing an item stops reminders for its current occurrence.",
    reminder_admin: "Reminder setup requires a Home Assistant administrator.",
    add_reminder: "Add reminder",
    delete_reminder: "Delete reminder?",
    reminder_type: "Reminder type",
    reminder_due: "Due item",
    reminder_recurring: "Recurring chore",
    reminder_location: "Shopping on zone entry",
    person: "Person",
    zone: "Zone",
    choose_value: "Choose a value",
    reminder_date: "Reminder date and time",
    recurrence_days: "Repeat every number of days (1\u2013365)",
    recurring_help: "Home Assistant reopens the item at the next occurrence.",
    repeat_until_complete: "Remind again until complete",
    reminder_once: "Once per occurrence",
    notification_target: "Deliver notification to",
    reminder_enabled: "Enabled",
    reminder_timezone: "Times use this device\u2019s time zone. Recurring chores preserve the Home Assistant local wall time.",
    reminder_location_help: "Uses the selected HA person\u2019s zone entry. Notify at most once an hour while items remain incomplete.",
    reminder_delivery_review: "Delivery needs review. Edit and save to retry."
  };

  // src/translations/he.json
  var he_default = {
    bulk_capture: "\u05D4\u05D5\u05E1\u05E4\u05D4 \u05DE\u05E8\u05D5\u05DB\u05D6\u05EA",
    capture_hint: "\u05D4\u05D3\u05D1\u05D9\u05E7\u05D5 \u05D0\u05D5 \u05D4\u05DB\u05EA\u05D9\u05D1\u05D5 \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05DE\u05D5\u05E4\u05E8\u05D3\u05D9\u05DD \u05D1\u05E9\u05D5\u05E8\u05D5\u05EA, \u05E4\u05E1\u05D9\u05E7\u05D9\u05DD \u05D0\u05D5 \u05E0\u05E7\u05D5\u05D3\u05D4\u05BE\u05E4\u05E1\u05D9\u05E7. \u05E0\u05D9\u05EA\u05DF \u05DC\u05E2\u05E8\u05D5\u05DA \u05DB\u05DC \u05E4\u05E8\u05D9\u05D8 \u05D1\u05D1\u05D3\u05D9\u05E7\u05D4.",
    capture_review: "\u05D1\u05D3\u05E7\u05D5 \u05D0\u05EA \u05D4\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD. \u05DB\u05E4\u05D9\u05DC\u05D5\u05D9\u05D5\u05EA \u05D0\u05E4\u05E9\u05E8\u05D9\u05D5\u05EA \u05D0\u05D9\u05E0\u05DF \u05DE\u05E1\u05D5\u05DE\u05E0\u05D5\u05EA.",
    capture_review_button: "\u05D1\u05D3\u05D9\u05E7\u05EA \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD",
    capture_save: "\u05E9\u05DE\u05D9\u05E8\u05EA \u05D4\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05E9\u05E0\u05D1\u05D7\u05E8\u05D5",
    capture_limit: "\u05D9\u05E9 \u05DC\u05D1\u05D3\u05D5\u05E7 1\u2013100 \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD, \u05E2\u05DD 1\u20131000 \u05EA\u05D5\u05D5\u05D9\u05DD \u05DC\u05E4\u05E8\u05D9\u05D8.",
    capture_select: "\u05D9\u05E9 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05DC\u05E4\u05D7\u05D5\u05EA \u05E4\u05E8\u05D9\u05D8 \u05D0\u05D7\u05D3.",
    likely_duplicate: "\u05DB\u05E4\u05D9\u05DC\u05D5\u05EA \u05D0\u05E4\u05E9\u05E8\u05D9\u05EA",
    capture_saved: "\u05D4\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05E0\u05E9\u05DE\u05E8\u05D5",
    capture_retry: "\u05D4\u05D4\u05D5\u05E1\u05E4\u05D4 \u05D4\u05E9\u05DE\u05D5\u05E8\u05D4 \u05DE\u05DE\u05EA\u05D9\u05E0\u05D4. \u05D4\u05DE\u05E9\u05D9\u05DB\u05D5 \u05DB\u05D3\u05D9 \u05DC\u05E0\u05E1\u05D5\u05EA \u05E9\u05D5\u05D1 \u05D1\u05D1\u05D8\u05D7\u05D4. \u05D0\u05DD \u05E4\u05E8\u05D9\u05D8 \u05D3\u05D5\u05E8\u05E9 \u05D1\u05D3\u05D9\u05E7\u05D4, \u05D1\u05D3\u05E7\u05D5 \u05D0\u05EA \u05D4\u05E8\u05E9\u05D9\u05DE\u05D4 \u05DC\u05E4\u05E0\u05D9 \u05D5\u05D9\u05EA\u05D5\u05E8 \u05E2\u05DC \u05D4\u05D0\u05D9\u05E9\u05D5\u05E8 \u05D5\u05D4\u05DE\u05E9\u05DA.",
    capture_browser_lock: "\u05D9\u05E9 \u05DC\u05D0\u05E4\u05E9\u05E8 \u05D0\u05D7\u05E1\u05D5\u05DF \u05D1\u05D3\u05E4\u05D3\u05E4\u05DF \u05DB\u05D3\u05D9 \u05DC\u05E9\u05DE\u05D5\u05E8 \u05D5\u05DC\u05D4\u05DE\u05E9\u05D9\u05DA \u05D4\u05D5\u05E1\u05E4\u05D4 \u05DE\u05E8\u05D5\u05DB\u05D6\u05EA.",
    resume_capture: "\u05D4\u05DE\u05E9\u05DA \u05D4\u05D5\u05E1\u05E4\u05D4 \u05E9\u05DE\u05D5\u05E8\u05D4",
    abandon_capture_item: "\u05D5\u05D9\u05EA\u05D5\u05E8 \u05E2\u05DC \u05D4\u05E4\u05E8\u05D9\u05D8 \u05E9\u05E0\u05D1\u05D3\u05E7 \u05D5\u05D4\u05DE\u05E9\u05DA",
    capture_abandon_confirm: "\u05D1\u05D3\u05E7\u05D5 \u05D0\u05DD \u05D4\u05E4\u05E8\u05D9\u05D8 \u05DB\u05D1\u05E8 \u05E7\u05D9\u05D9\u05DD \u05D1\u05E8\u05E9\u05D9\u05DE\u05D4. \u05D5\u05D9\u05EA\u05D5\u05E8 \u05E2\u05DC \u05D4\u05D0\u05D9\u05E9\u05D5\u05E8 \u05E9\u05D5\u05DE\u05E8 \u05E9\u05D9\u05E0\u05D5\u05D9 \u05E9\u05DB\u05D1\u05E8 \u05D1\u05D5\u05E6\u05E2 \u05D5\u05DE\u05DE\u05E9\u05D9\u05DA \u05E2\u05DD \u05D4\u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05E9\u05E0\u05D5\u05EA\u05E8\u05D5.",
    dictate_items: "\u05D4\u05DB\u05EA\u05D1\u05EA \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD",
    dictation_unavailable: "\u05D4\u05DB\u05EA\u05D1\u05D4 \u05D0\u05D9\u05E0\u05D4 \u05D6\u05DE\u05D9\u05E0\u05D4. \u05D4\u05E9\u05EA\u05DE\u05E9\u05D5 \u05D1\u05D4\u05DB\u05EA\u05D1\u05D4 \u05D1\u05DE\u05E7\u05DC\u05D3\u05EA \u05D0\u05D5 \u05D4\u05D3\u05D1\u05D9\u05E7\u05D5 \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD.",
    reminders: "\u05EA\u05D6\u05DB\u05D5\u05E8\u05D5\u05EA",
    reminder_owned: "Home Assistant \u05DE\u05EA\u05D6\u05DE\u05DF \u05D5\u05E9\u05D5\u05DC\u05D7 \u05EA\u05D6\u05DB\u05D5\u05E8\u05D5\u05EA. \u05D4\u05E9\u05DC\u05DE\u05EA \u05E4\u05E8\u05D9\u05D8 \u05E2\u05D5\u05E6\u05E8\u05EA \u05D0\u05EA \u05D4\u05EA\u05D6\u05DB\u05D5\u05E8\u05D5\u05EA \u05DC\u05DE\u05D5\u05E4\u05E2 \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9.",
    reminder_admin: "\u05D4\u05D2\u05D3\u05E8\u05EA \u05EA\u05D6\u05DB\u05D5\u05E8\u05D5\u05EA \u05D3\u05D5\u05E8\u05E9\u05EA \u05D4\u05E8\u05E9\u05D0\u05EA \u05DE\u05E0\u05D4\u05DC \u05D1\u05BEHome Assistant.",
    add_reminder: "\u05D4\u05D5\u05E1\u05E4\u05EA \u05EA\u05D6\u05DB\u05D5\u05E8\u05EA",
    delete_reminder: "\u05DC\u05DE\u05D7\u05D5\u05E7 \u05EA\u05D6\u05DB\u05D5\u05E8\u05EA?",
    reminder_type: "\u05E1\u05D5\u05D2 \u05EA\u05D6\u05DB\u05D5\u05E8\u05EA",
    reminder_due: "\u05E4\u05E8\u05D9\u05D8 \u05E2\u05DD \u05DE\u05D5\u05E2\u05D3 \u05D9\u05E2\u05D3",
    reminder_recurring: "\u05DE\u05D8\u05DC\u05D4 \u05D7\u05D5\u05D6\u05E8\u05EA",
    reminder_location: "\u05E7\u05E0\u05D9\u05D5\u05EA \u05D1\u05DB\u05E0\u05D9\u05E1\u05D4 \u05DC\u05D0\u05D6\u05D5\u05E8",
    person: "\u05D0\u05D3\u05DD",
    zone: "\u05D0\u05D6\u05D5\u05E8",
    choose_value: "\u05D9\u05E9 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05E2\u05E8\u05DA",
    reminder_date: "\u05EA\u05D0\u05E8\u05D9\u05DA \u05D5\u05E9\u05E2\u05EA \u05EA\u05D6\u05DB\u05D5\u05E8\u05EA",
    recurrence_days: "\u05D7\u05D6\u05E8\u05D4 \u05D1\u05DB\u05DC \u05DE\u05E1\u05E4\u05E8 \u05D9\u05DE\u05D9\u05DD (1\u2013365)",
    recurring_help: "Home Assistant \u05E4\u05D5\u05EA\u05D7 \u05DE\u05D7\u05D3\u05E9 \u05D0\u05EA \u05D4\u05E4\u05E8\u05D9\u05D8 \u05D1\u05DE\u05D5\u05E4\u05E2 \u05D4\u05D1\u05D0.",
    repeat_until_complete: "\u05EA\u05D6\u05DB\u05D5\u05E8\u05EA \u05E0\u05D5\u05E1\u05E4\u05EA \u05E2\u05D3 \u05DC\u05D4\u05E9\u05DC\u05DE\u05D4",
    reminder_once: "\u05E4\u05E2\u05DD \u05D0\u05D7\u05EA \u05D1\u05DB\u05DC \u05DE\u05D5\u05E4\u05E2",
    notification_target: "\u05E9\u05DC\u05D9\u05D7\u05EA \u05D4\u05D4\u05EA\u05E8\u05D0\u05D4 \u05D0\u05DC",
    reminder_enabled: "\u05E4\u05E2\u05D9\u05DC",
    reminder_timezone: "\u05D4\u05D6\u05DE\u05E0\u05D9\u05DD \u05DE\u05D5\u05E6\u05D2\u05D9\u05DD \u05DC\u05E4\u05D9 \u05D0\u05D6\u05D5\u05E8 \u05D4\u05D6\u05DE\u05DF \u05E9\u05DC \u05DE\u05DB\u05E9\u05D9\u05E8 \u05D6\u05D4. \u05DE\u05D8\u05DC\u05D5\u05EA \u05D7\u05D5\u05D6\u05E8\u05D5\u05EA \u05E0\u05E9\u05DE\u05E8\u05D5\u05EA \u05DC\u05E4\u05D9 \u05D4\u05E9\u05E2\u05D4 \u05D4\u05DE\u05E7\u05D5\u05DE\u05D9\u05EA \u05E9\u05DC Home Assistant.",
    reminder_location_help: "\u05DE\u05E9\u05EA\u05DE\u05E9 \u05D1\u05DB\u05E0\u05D9\u05E1\u05D4 \u05DC\u05D0\u05D6\u05D5\u05E8 \u05E9\u05DC \u05D4\u05D0\u05D3\u05DD \u05E9\u05E0\u05D1\u05D7\u05E8 \u05D1\u05BEHA. \u05D4\u05EA\u05E8\u05D0\u05D4 \u05DC\u05DB\u05DC \u05D4\u05D9\u05D5\u05EA\u05E8 \u05E4\u05E2\u05DD \u05D1\u05E9\u05E2\u05D4 \u05DB\u05E9\u05E0\u05D5\u05EA\u05E8\u05D5 \u05E4\u05E8\u05D9\u05D8\u05D9\u05DD \u05E9\u05DC\u05D0 \u05D4\u05D5\u05E9\u05DC\u05DE\u05D5.",
    reminder_delivery_review: "\u05D9\u05E9 \u05DC\u05D1\u05D3\u05D5\u05E7 \u05D0\u05EA \u05D4\u05E9\u05DC\u05D9\u05D7\u05D4. \u05E2\u05E8\u05DB\u05D5 \u05D5\u05E9\u05DE\u05E8\u05D5 \u05DB\u05D3\u05D9 \u05DC\u05E0\u05E1\u05D5\u05EA \u05E9\u05D5\u05D1."
  };

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/dom.js
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== void 0) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function icon(name) {
    const node = el("ha-icon");
    node.setAttribute("icon", name);
    return node;
  }
  function button(text, handler, disabled = false, className) {
    const registry = document.defaultView?.customElements;
    const native = registry?.get("ha-button") ? "ha-button" : registry?.get("mwc-button") ? "mwc-button" : "button";
    const node = el(native, text, className);
    node.type = "button";
    node.disabled = disabled;
    if (native === "ha-button") node.appearance = className?.split(" ").includes("primary") ? "accent" : "plain";
    if (native === "mwc-button") node.raised = Boolean(className?.split(" ").includes("primary"));
    node.addEventListener("click", () => {
      if (!node.disabled) handler();
    });
    return node;
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/native.js
  function actionButton(label, handler, disabled = false, appearance = "plain") {
    const modern = Boolean(customElements.get("ha-button"));
    const node = el(modern ? "ha-button" : "mwc-button", label);
    node.type = "button";
    node.disabled = disabled;
    if (modern) {
      node.appearance = appearance === "danger" ? "plain" : appearance;
      node.variant = appearance === "danger" ? "danger" : "brand";
    } else {
      node.raised = appearance === "accent";
      if (appearance === "danger") node.classList.add("destructive");
    }
    node.addEventListener("click", () => {
      if (!node.disabled) handler();
    });
    return node;
  }
  function iconButton(label, name, handler, disabled = false) {
    const node = el("ha-icon-button");
    node.label = label;
    node.setAttribute("aria-label", label);
    node.disabled = disabled;
    node.append(icon(name));
    node.addEventListener("click", () => {
      if (!node.disabled) handler();
    });
    return node;
  }
  function nativeTextField(label, value, change) {
    const node = el(customElements.get("ha-input") ? "ha-input" : "ha-textfield");
    node.label = label;
    node.placeholder = label;
    node.value = value;
    node.setAttribute("aria-label", label);
    node.addEventListener("input", () => change(node.value));
    return node;
  }
  function nativeForm(hass, schema, data, change) {
    const form = el("ha-form");
    form.hass = hass;
    form.schema = schema;
    form.data = data;
    form.computeLabel = (field) => field.label;
    form.computeHelper = (field) => field.helper;
    form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      form.data = event.detail.value;
      change(event.detail.value);
    });
    return form;
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/styles.js
  var panelHeaderStyles = `
  .ha-plus-header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: var(--header-height, 56px);
    min-height: var(--header-height, 56px);
    padding: 0 12px;
    box-sizing: border-box;
    font-family: var(--ha-font-family-body, var(--primary-font-family, Roboto, sans-serif));
    border-bottom: 1px solid var(--divider-color, #e0e0e0);
    background: var(--app-header-background-color, var(--primary-background-color, #fafafa));
    color: var(--app-header-text-color, var(--primary-text-color, #212121));
  }
  .ha-plus-header-heading { flex: 1; min-width: 0; }
  .ha-plus-header h1 { margin: 0; font-size: 20px; font-weight: 400; line-height: 24px; overflow-wrap: anywhere; }
  .ha-plus-header-icon { width: 32px; height: 32px; object-fit: contain; flex-shrink: 0; }
  .ha-plus-header :is(ha-menu-button, ha-icon-button) { flex-shrink: 0; }
  @media (max-width: 480px) {
    .ha-plus-header { gap: 4px; padding-inline: 4px; }
    .ha-plus-header h1 { font-size: 18px; line-height: 22px; }
  }
`;
  var themeStyles = `${panelHeaderStyles}
  :host { display:block; color:var(--primary-text-color,#212121); font-family:var(--primary-font-family,var(--paper-font-body1_-_font-family,Roboto,sans-serif)); }
  *, *::before, *::after { box-sizing:border-box; }
  [hidden] { display:none !important; }
  a { color:var(--primary-color,#03a9f4); }
  ha-icon { flex-shrink:0; }
  button, input, select, textarea { font:inherit; }
  button { min-height:44px; padding:10px 16px; border:0; border-radius:var(--ha-button-border-radius,999px); background:var(--secondary-background-color,#f5f5f5); color:var(--primary-color,#03a9f4); cursor:pointer; font-weight:500; }
  button:hover { filter:brightness(.96); }
  button.primary { background:var(--primary-color,#03a9f4); color:var(--text-primary-color,#fff); }
  button.danger { color:var(--error-color,#db4437); }
  button:disabled { opacity:.5; cursor:default; }
  :is(button,input,select,textarea,a,summary,[tabindex]):focus-visible { outline:2px solid var(--primary-color,#03a9f4); outline-offset:3px; }
  .icon-button { display:grid; place-items:center; width:44px; height:44px; min-width:44px; padding:0; border-radius:50%; color:inherit; background:transparent; }
  .icon-button:hover { background:var(--secondary-background-color,#f5f5f5); }
  input:not([type=checkbox]):not([type=radio]), textarea { min-height:48px; border:1px solid var(--divider-color,#e0e0e0); border-radius:var(--ha-input-border-radius,14px); padding:10px 14px; color:var(--primary-text-color,#212121); background:var(--secondary-background-color,#f5f5f5); max-width:100%; }
  ha-card { display:block; background:var(--ha-card-background,var(--card-background-color,#fff)); color:var(--primary-text-color,#212121); border-radius:var(--ha-card-border-radius,12px); box-shadow:var(--ha-card-box-shadow,none); border:var(--ha-card-border-width,1px) solid var(--ha-card-border-color,var(--divider-color,#e0e0e0)); }
  .field { position:relative; min-width:0; }
  .field-label { display:block; margin-bottom:8px; color:var(--secondary-text-color,#727272); font-size:14px; }
  .combobox { display:flex; align-items:center; gap:8px; width:100%; justify-content:space-between; text-align:start; border:1px solid var(--divider-color,#e0e0e0); border-radius:14px; color:var(--primary-text-color,#212121); min-height:48px; padding:10px 14px; }
  .combobox span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .listbox { position:absolute; z-index:10; inset-inline:0; top:100%; margin-top:4px; max-height:300px; overflow:auto; padding:6px; background:var(--card-background-color,#fff); border:1px solid var(--divider-color,#e0e0e0); border-radius:14px; box-shadow:var(--ha-card-box-shadow,0 4px 16px #0003); }
  .option { display:block; width:100%; text-align:start; border-radius:10px; background:transparent; color:var(--primary-text-color,#212121); white-space:normal; overflow-wrap:anywhere; }
  .option[aria-selected=true] { color:var(--primary-color,#03a9f4); background:var(--secondary-background-color,#f5f5f5); }
  .ha-plus-content { max-width:1000px; margin:auto; padding:24px; }
  .notice { padding:12px 16px; margin-bottom:16px; background:var(--secondary-background-color,#f5f5f5); border-radius:14px; overflow-wrap:anywhere; }
  .error { color:var(--error-color,#db4437); white-space:pre-wrap; }
  dialog { font:inherit; background:var(--ha-card-background,var(--card-background-color,#fff)); color:var(--primary-text-color,#212121); border:1px solid var(--divider-color,#e0e0e0); border-radius:var(--ha-dialog-border-radius,20px); padding:24px; width:420px; max-width:calc(100% - 32px); max-height:calc(100% - 32px); overflow:auto; }
  dialog::backdrop { background:#0008; }
  dialog h2 { margin:0 0 16px; font-size:1.3rem; }
  dialog p { white-space:pre-line; overflow-wrap:anywhere; }
  dialog form { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:12px; margin-top:24px; }
  @media(max-width:700px) { .ha-plus-content { padding:16px; } .ha-plus-header h1 { font-size:18px; } }
`;
  var nativeStyles = `
  .ha-plus-header-heading { flex: 1; min-width: 0; }
  .ha-plus-header-heading h1 { overflow-wrap: anywhere; }
  .ha-plus-header-heading p { margin: 4px 0 0; font-size: 12px; }
  .ha-plus-dialog-message { white-space: pre-line; overflow-wrap: anywhere; padding: 8px 24px; }
  .ha-plus-dialog-actions { display: flex; flex-wrap: wrap; justify-content: end; gap: 8px; }
  ha-alert.notice { padding: 0; background: transparent; }
  ha-form.field { min-width: 0; }
  ha-dialog { --mdc-dialog-min-width: min(420px, calc(100vw - 32px)); --mdc-dialog-max-width: 560px; }
`;
  var appStyles = `${themeStyles}${nativeStyles}
  :host {
    container-type: inline-size;
  }

  h2 {
    font-size: 20px;
    font-weight: 500;
    margin: 0 0 16px;
  }

  h3 {
    font-size: 16px;
    margin: 0;
  }

  p {
    line-height: 1.5;
  }

  section {
    margin-bottom: 24px;
  }

  details {
    margin-top: 16px;
  }

  summary {
    cursor: pointer;
    padding: 8px 0;
  }

  .ha-plus-muted,
  .ha-plus-message {
    color: var(--secondary-text-color, #727272);
    font-size: 14px;
    overflow-wrap: anywhere;
  }

  .ha-plus-message {
    align-self: center;
  }

  .ha-plus-padded-card {
    padding: 20px;
    margin-bottom: 20px;
  }

  .ha-plus-row,
  .ha-plus-chips,
  .ha-plus-card-actions,
  .ha-plus-toolbar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .ha-plus-row h3 {
    flex: 1;
  }

  .ha-plus-chips {
    margin-top: 12px;
  }

  .ha-plus-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 7px 12px;
    border-radius: 999px;
    background: var(--secondary-background-color, #f5f5f5);
    border: 1px solid var(--divider-color, #e0e0e0);
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .ha-plus-chip.active {
    color: var(--primary-color, #03a9f4);
    background: var(--primary-color-light, var(--secondary-background-color, #f5f5f5));
    border-color: var(--primary-color, #03a9f4);
  }

  .ha-plus-chip ha-icon {
    --mdc-icon-size: 18px;
  }

  .ha-plus-form-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
    align-items: end;
    gap: 12px;
  }


  .ha-plus-value {
    margin: 12px 0 4px;
    font-size: 20px;
    font-weight: 500;
  }

  .ha-plus-card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 16px;
  }

  .ha-plus-card-grid > ha-card {
    margin: 0;
  }

  .ha-plus-detail-row {
    padding: 12px 0;
    border-bottom: 1px solid var(--divider-color, #e0e0e0);
    overflow-wrap: anywhere;
  }

  .ha-plus-detail-row:last-child {
    border: 0;
  }

  .ha-plus-create {
    margin: 16px 0;
  }

  .ha-plus-create form {
    display: flex;
    align-items: end;
    gap: 12px;
    flex-wrap: wrap;
    margin-top: 12px;
  }

  .ha-plus-compact-content {
    padding: 16px;
  }

  .ha-plus-compact .ha-plus-form-grid {
    grid-template-columns: 1fr;
  }

  .ha-plus-compact .ha-plus-card-grid {
    display: block;
  }

  .ha-plus-compact .ha-plus-group {
    margin-bottom: 12px;
    padding: 12px;
  }

  .ha-plus-detail-card {
    overflow: hidden;
  }

  .ha-plus-card-header {
    display: grid;
    align-items: center;
    cursor: pointer;
    gap: 16px;
    grid-template-columns: 64px minmax(0, 1fr);
    padding: 20px 20px 12px;
  }

  .ha-plus-card-header h2 {
    line-height: 1.3;
    margin-bottom: 4px;
    overflow-wrap: anywhere;
  }

  .ha-plus-card-header:focus-visible {
    outline-offset: -2px;
  }

  .ha-plus-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--secondary-background-color, #f5f5f5);
    border-radius: 50%;
    height: 64px;
    width: 64px;
    overflow: hidden;
  }

  .ha-plus-avatar img {
    height: 100%;
    width: 100%;
    object-fit: cover;
  }

  .ha-plus-avatar ha-icon {
    color: var(--primary-color, #03a9f4);
    --mdc-icon-size: 34px;
  }

  .ha-plus-status {
    font-weight: 500;
    text-transform: capitalize;
    overflow-wrap: anywhere;
  }

  [data-tone=success] {
    color: var(--success-color, #43a047);
  }

  [data-tone=warning] {
    color: var(--warning-color, #ff9800);
  }

  [data-tone=error] {
    color: var(--error-color, #db4437);
  }

  .ha-plus-description {
    color: var(--secondary-text-color, #727272);
    margin: 0;
    padding: 0 20px 16px;
    overflow-wrap: anywhere;
  }

  .ha-plus-stats {
    display: grid;
    gap: 1px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    background: var(--divider-color, #e0e0e0);
    border-block: 1px solid var(--divider-color, #e0e0e0);
  }

  .ha-plus-stat {
    display: grid;
    align-items: center;
    grid-template-columns: 24px minmax(0, 1fr);
    gap: 10px;
    min-height: 64px;
    padding: 10px 14px;
    border: 0;
    border-radius: 0;
    background: var(--card-background-color, #fff);
    color: var(--primary-text-color, #212121);
    text-align: start;
  }

  .ha-plus-stat:hover {
    background: var(--secondary-background-color, #f5f5f5);
  }

  .ha-plus-stat ha-icon {
    color: var(--state-icon-color, #44739e);
  }

  .ha-plus-stat-label {
    color: var(--secondary-text-color, #727272);
    display: block;
    font-size: 0.78rem;
  }

  .ha-plus-stat-value {
    display: block;
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ha-plus-card-actions {
    padding: 16px 20px 20px;
  }

  .ha-plus-feedback {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    max-width: 100%;
    position: relative;
    overflow: hidden;
  }

  button.ha-plus-feedback.success {
    background: var(--success-color, #43a047);
    opacity: 1;
    cursor: default;
  }

  .ha-plus-feedback.success::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: #fff6;
    animation: ha-plus-splash 600ms ease-out forwards;
  }

  .ha-plus-feedback.success ha-icon {
    animation: ha-plus-check-in 350ms ease-out;
  }

  .ha-plus-toolbar {
    gap: 12px;
    margin-bottom: 16px;
  }

  .ha-plus-toolbar button[aria-pressed=true] {
    background: var(--primary-color, #03a9f4);
    color: var(--text-primary-color, #fff);
  }

  .ha-plus-table {
    overflow-x: auto;
    background: var(--card-background-color, #fff);
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: var(--ha-card-border-radius, 12px);
  }

  .ha-plus-table table {
    border-collapse: collapse;
    width: 100%;
    white-space: nowrap;
  }

  .ha-plus-table th,
  .ha-plus-table td {
    text-align: start;
    padding: 12px;
    border-bottom: 1px solid var(--divider-color, #e0e0e0);
  }

  .ha-plus-table input[type=checkbox] {
    width: 20px;
    height: 20px;
    accent-color: var(--primary-color, #03a9f4);
    cursor: pointer;
  }

  .ha-plus-text-button {
    background: transparent;
    border: 0;
    padding: 4px;
    text-align: start;
  }

  @keyframes ha-plus-splash {
    from { transform: scale(0); opacity: 1; }
    to { transform: scale(2); opacity: 0; }
  }

  @keyframes ha-plus-check-in {
    from { transform: scale(0.4); }
    to { transform: scale(1); }
  }

  @media (max-width: 700px) {
    .ha-plus-form-grid {
      grid-template-columns: 1fr 1fr;
    }

    .ha-plus-form-grid .field:first-child,
    .ha-plus-form-grid .primary {
      grid-column: 1 / -1;
    }
  }

  @container (max-width: 420px) {
    .ha-plus-stats {
      grid-template-columns: 1fr;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ha-plus-feedback.success::after,
    .ha-plus-feedback.success ha-icon {
      animation: none;
    }

    .ha-plus-feedback.success::after {
      display: none;
    }
  }
`;

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/preferences.js
  function haContext() {
    if (typeof window === "undefined") return void 0;
    try {
      return window.parent?.document.querySelector("home-assistant")?.hass || window.document.querySelector("home-assistant")?.hass;
    } catch {
      return void 0;
    }
  }
  function preferences(hass = haContext()) {
    const locale = hass?.locale || {};
    const language = locale.language || hass?.language || "en";
    const numberLocales = { comma_decimal: "en-US", decimal_comma: "de-DE", space_comma: "sv-SE" };
    const numberLanguage = numberLocales[locale.number_format] || (locale.number_format === "system" && typeof navigator !== "undefined" ? navigator.language : language);
    const direction = hass?.translationMetadata?.translations?.[language]?.isRTL || /^(ar|fa|he|ur)(-|$)/i.test(language) ? "rtl" : "ltr";
    const dateLocales = { DMY: "en-GB", MDY: "en-US", YMD: "sv-SE" };
    const dateLanguage = dateLocales[locale.date_format] || (locale.date_format === "system" && typeof navigator !== "undefined" ? navigator.language : language);
    const timeLanguage = locale.time_format === "system" && typeof navigator !== "undefined" ? navigator.language : language;
    const languageHour12 = new Intl.DateTimeFormat(timeLanguage, { hour: "numeric" }).resolvedOptions().hour12;
    return {
      dateLanguage,
      language,
      direction,
      numberLanguage,
      useGrouping: locale.number_format !== "none",
      timeZone: locale.time_zone === "local" ? Intl.DateTimeFormat().resolvedOptions().timeZone : hass?.config?.time_zone,
      hour12: ["12", "am_pm"].includes(locale.time_format) ? true : ["24", "twenty_four"].includes(locale.time_format) ? false : languageHour12,
      unitSystem: { ...hass?.config?.unit_system }
    };
  }
  function applyPreferences(host, hass) {
    const value = preferences(hass);
    if (host.getAttribute("dir") !== value.direction) host.setAttribute("dir", value.direction);
    if (host.getAttribute("lang") !== value.language) host.setAttribute("lang", value.language);
    return value;
  }
  function formatNumber(hass, value, options2 = {}) {
    const settings = preferences(hass);
    return new Intl.NumberFormat(settings.numberLanguage, { useGrouping: settings.useGrouping, ...options2 }).format(value);
  }
  function formatDateTime(hass, value, options2 = {}) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "\u2014";
    const settings = preferences(hass);
    const dateOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    return new Intl.DateTimeFormat(settings.dateLanguage, {
      dateStyle: "medium",
      timeStyle: dateOnly ? void 0 : "short",
      timeZone: dateOnly ? "UTC" : settings.timeZone,
      hour12: settings.hour12,
      ...options2
    }).format(date);
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/translations/en.json
  var en_default2 = {
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    delete: "Delete",
    edit: "Edit",
    add: "Add",
    refresh: "Refresh",
    loading: "Loading\u2026",
    retry: "Retry",
    settings: "Settings",
    yes: "Yes",
    no: "No",
    apply: "Apply",
    confirm: "Confirm",
    more_actions: "More actions",
    dashboard_load_failed: "Home Assistant's dashboard controls could not load. Reload and try again.",
    controls_load_failed: "Home Assistant's to-do controls could not load. Reload and try again.",
    component_load_failed: "Home Assistant could not load {component}. Reload and try again."
  };

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/localize.js
  var nativeKeys = {
    save: "ui.common.save",
    cancel: "ui.common.cancel",
    close: "ui.common.close",
    delete: "ui.common.delete",
    edit: "ui.common.edit",
    add: "ui.common.add",
    refresh: "ui.common.refresh",
    loading: "ui.common.loading",
    retry: "ui.common.retry",
    yes: "ui.common.yes",
    no: "ui.common.no",
    apply: "ui.common.apply"
  };
  function localize(hass, messages, key2, values = {}) {
    const shortKey = key2.replace(/^common\./, "");
    const nativeKey = nativeKeys[shortKey];
    const native = nativeKey && hass?.localize?.(nativeKey);
    const message = native && native !== nativeKey ? native : messages[key2] || en_default2[shortKey] || key2;
    return String(message).replace(/\{([\w]+)\}/g, (match, name) => {
      if (!Object.hasOwn(values, name)) return match;
      return typeof values[name] === "number" ? formatNumber(hass, values[name]) : String(values[name]);
    });
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/ha-actions.js
  function integrationUrl(domain, add = false) {
    if (!/^[a-z0-9_]+$/.test(domain)) throw new TypeError("Invalid integration domain");
    return add ? `/config/integrations/dashboard/add?domain=${domain}` : `/config/integrations/integration/${domain}`;
  }
  function showToast(host, message) {
    if (!host) {
      try {
        host = window.parent.document.querySelector("home-assistant");
      } catch {
        return false;
      }
    }
    if (!host) return false;
    const Event = host.ownerDocument.defaultView.CustomEvent;
    host.dispatchEvent(new Event("hass-notification", { bubbles: true, composed: true, detail: { message } }));
    return true;
  }
  function navigate(host, path) {
    if (!path.startsWith("/") || path.startsWith("//")) throw new TypeError("Navigation must stay within Home Assistant");
    const view = host?.ownerDocument.defaultView || window.parent;
    view.history.pushState(null, "", path);
    view.dispatchEvent(new view.CustomEvent("location-changed", { detail: { replace: false } }));
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/collection-layout.js
  var collectionLayoutStyles = `
  .ha-plus-collection-layout {
    --ha-plus-collection-header-height: var(--header-height, 56px);
    display: grid;
    grid-template-columns: 256px minmax(0, 1fr);
    min-height: calc(100dvh - var(--ha-plus-collection-header-height));
  }
  .ha-plus-collection-layout.ha-plus-embedded { --ha-plus-collection-header-height: 0px; }
  .ha-plus-collection-nav {
    display: flex;
    flex-direction: column;
    position: sticky;
    top: var(--ha-plus-collection-header-height);
    height: calc(100dvh - var(--ha-plus-collection-header-height));
    box-sizing: border-box;
    padding: 12px 8px;
    border-inline-end: 1px solid var(--divider-color, #e0e0e0);
    background: var(--sidebar-background-color, var(--card-background-color, #fff));
  }
  .ha-plus-collection-items { flex: 1; overflow: auto; min-height: 0; }
  .ha-plus-collection-nav h2 { margin: 20px 16px 8px; color: var(--secondary-text-color, #727272); font-size: 12px; font-weight: 500; }
  .ha-plus-collection-item {
    display: flex; align-items: center; gap: 16px; width: 100%; min-height: 56px;
    box-sizing: border-box; padding: 8px 16px; border: 0; border-radius: 4px;
    background: transparent; color: var(--primary-text-color, #212121); text-align: start;
    font: inherit; text-decoration: none; cursor: pointer;
  }
  .ha-plus-collection-item:hover { background: var(--secondary-background-color, #f5f5f5); }
  .ha-plus-collection-item[aria-current=page] { color: var(--primary-color, #03a9f4); background: var(--ha-color-fill-primary-quiet-resting, var(--secondary-background-color, #f5f5f5)); }
  .ha-plus-collection-item:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; }
  .ha-plus-collection-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .ha-plus-collection-count { color: var(--secondary-text-color, #727272); font-size: 12px; }
  .ha-plus-collection-create { padding: 16px 8px 4px; }
  .ha-plus-create-button {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    min-height: 40px; padding: 0 16px; border: 0; border-radius: var(--ha-button-border-radius, 999px);
    background: var(--ha-color-fill-primary-normal-resting, #d9f2fc);
    color: var(--ha-color-on-primary-quiet, var(--primary-color, #03a9f4));
    text-decoration: none; font: 500 14px var(--ha-font-family-body, var(--primary-font-family, Roboto, sans-serif)); cursor: pointer;
  }
  ha-button.ha-plus-create-button, mwc-button.ha-plus-create-button { padding: 0; background: transparent; }
  .ha-plus-collection-create .ha-plus-create-button { width: 100%; box-sizing: border-box; --ha-button-width: 100%; }
  .ha-plus-create-button:hover { background: var(--ha-color-fill-primary-normal-hover, #caebf9); }
  .ha-plus-create-button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 3px; }
  .ha-plus-create-button ha-icon { --mdc-icon-size: 20px; }
  .ha-plus-collection-body { display: flex; flex-direction: column; min-width: 0; min-height: calc(100dvh - var(--ha-plus-collection-header-height)); }
  .ha-plus-collection-content { flex: 1; min-width: 0; width: 100%; max-width: 1000px; margin-inline: auto; padding: 24px; box-sizing: border-box; }
  .ha-plus-collection-mobile { display: none; padding: 16px; }
  .ha-plus-collection-mobile label { display: block; margin-bottom: 8px; color: var(--secondary-text-color, #727272); }
  .ha-plus-collection-mobile select { width: 100%; min-height: 48px; padding: 8px 12px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #212121); border: 1px solid var(--divider-color, #e0e0e0); border-radius: 4px; font: inherit; }
  .ha-plus-collection-mobile .ha-plus-create-button { margin-top: 12px; }
  .ha-plus-collection-host { container-type: inline-size; }
  @media (max-width: 750px) {
    .ha-plus-collection-layout { display: block; }
    .ha-plus-collection-nav { display: none; }
    .ha-plus-collection-mobile { display: block; }
    .ha-plus-collection-content { padding: 0 16px 24px; }
  }
  @container (max-width: 750px) {
    .ha-plus-collection-layout { display: block; }
    .ha-plus-collection-nav { display: none; }
    .ha-plus-collection-mobile { display: block; }
    .ha-plus-collection-content { padding: 0 16px 24px; }
  }
`;
  function collectionCreateButton(label, handler, disabled = false) {
    const control = button(void 0, handler, disabled, "ha-plus-create-button");
    if (control.localName === "ha-button") control.appearance = "filled";
    const plus = icon("mdi:plus");
    if (control.localName !== "button") plus.slot = control.localName === "mwc-button" ? "icon" : "start";
    control.append(plus, document.createTextNode(label));
    return control;
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/collections.js
  var collectionStyles = `${appStyles}${collectionLayoutStyles}

  :host {
    display: block;
    container-type: inline-size;
    color: var(--primary-text-color);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, sans-serif));
    font-size: var(--ha-font-size-m, 14px);
    background: var(--primary-background-color);
  }

  * {
    box-sizing: border-box;
  }

  [hidden] {
    display: none !important;
  }

  .content { width: 100%; max-width: 680px; min-width: 0; margin: 0 auto; padding: 24px; }

  ha-card {
    display: block;
    overflow: hidden;
  }

  .card-header {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 16px 8px 8px 24px;
  }

  .card-header h2 {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 24px;
    font-weight: 400;
    overflow-wrap: anywhere;
  }

  .list-metadata {
    padding: 0 24px 8px;
  }

  .add {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px 16px;
  }

  .add ha-input, .add ha-textfield {
    flex: 1;
    min-width: 0;
  }

  .filters {
    padding: 0 16px 16px;
    border-bottom: 1px solid var(--divider-color);
  }

  .section-title {
    margin: 0;
    padding: 16px 24px 8px;
    color: var(--secondary-text-color);
    font-size: 14px;
    font-weight: 500;
  }

  .group-title {
    margin: 0;
    padding: 12px 24px 4px;
    font-size: 14px;
    font-weight: 500;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 56px;
    padding: 4px 16px 4px 24px;
  }

  .item + .item {
    border-top: 1px solid var(--divider-color);
  }

  .item ha-checkbox {
    flex-shrink: 0;
  }

  .item-body {
    flex: 1;
    min-width: 0;
    padding: 8px 0;
  }

  .item-name {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 16px;
    text-align: start;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .completed .item-name {
    text-decoration: line-through;
    color: var(--secondary-text-color);
  }

  .metadata, .details {
    color: var(--secondary-text-color);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .metadata {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0 12px;
  }

  .metadata ha-icon {
    --mdc-icon-size: 14px;
    margin-inline-end: 4px;
    vertical-align: text-bottom;
  }

  .tag {
    color: var(--primary-color);
  }

  .details {
    white-space: pre-wrap;
  }

  .notice {
    display: block;
    margin: 16px;
    padding: 0;
    background: transparent;
    border-radius: 0;
  }

  .empty {
    margin: 0;
    padding: 24px;
    color: var(--secondary-text-color);
    line-height: 1.5;
  }

  .empty a {
    color: var(--primary-color);
  }

  .dialog-content {
    padding: 8px 24px 24px;
  }

  .dialog-content ha-form {
    display: block;
  }

  .dialog-content h3 {
    margin: 24px 0 8px;
    font-size: 16px;
    font-weight: 500;
  }

  .dialog-content p {
    line-height: 1.5;
  }

  .dialog-content ha-alert {
    display: block;
    margin-bottom: 16px;
  }

  .muted {
    color: var(--secondary-text-color);
    font-size: 14px;
  }

  .field-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 56px;
    border-bottom: 1px solid var(--divider-color);
  }

  .field-row .field-description {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .field-row small {
    display: block;
    color: var(--secondary-text-color);
  }

  .dialog-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }

  ha-dialog {
    --dialog-content-padding: 0;
    --mdc-dialog-min-width: min(560px, calc(100vw - 32px));
    --mdc-dialog-max-width: 560px;
  }

  .destructive {
    --mdc-theme-primary: var(--error-color);
  }

  .compact .toolbar {
    display: none;
  }

  .compact .ha-plus-collection-layout {
    display: block;
    min-height: 0;
  }

  .compact .ha-plus-collection-body { min-height: 0; }

  .compact .ha-plus-collection-nav {
    display: none;
  }

  .compact .ha-plus-collection-mobile {
    display: block;
    padding: 0 0 12px;
  }

  .compact .content {
    max-width: none;
    padding: 0;
  }

  @container (max-width: 750px) {
    .content {
      padding: 0 16px 24px;
    }
    .card-header {
      padding-inline-start: 16px;
    }
    .card-header h2 {
      font-size: 22px;
    }
    .list-metadata {
      padding-inline: 16px;
    }
  }
`;

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/loader.js
  var nativeComponents;
  async function loadNativeComponents(host) {
    const required = ["ha-form", "ha-checkbox", "ha-dialog", "ha-icon-button"];
    if (required.every((name) => customElements.get(name))) return;
    if (!nativeComponents) {
      nativeComponents = (async () => {
        if (!window.loadCardHelpers) {
          let resolver = host;
          while (resolver && resolver.localName !== "partial-panel-resolver") {
            resolver = resolver.parentElement || resolver.getRootNode().host;
          }
          const dashboard = Object.values(resolver?.routerOptions?.routes || {}).find((route) => route.tag === "ha-panel-lovelace");
          if (!dashboard?.load) {
            throw new Error(localize(host._hass, en_default2, "dashboard_load_failed"));
          }
          await dashboard.load();
        }
        const helpers = await window.loadCardHelpers();
        const entities = helpers.createCardElement({ type: "entities", entities: [] });
        await entities.constructor.getConfigElement();
        helpers.createCardElement({ type: "todo-list", entity: "todo.ha_plus_ui" });
        let loadingTimeout;
        try {
          await Promise.race([
            customElements.whenDefined("hui-todo-list-card"),
            new Promise((_, reject) => {
              loadingTimeout = setTimeout(() => reject(new Error(localize(host._hass, en_default2, "controls_load_failed"))), 15e3);
            })
          ]);
        } finally {
          clearTimeout(loadingTimeout);
        }
        for (const name of required) {
          if (!customElements.get(name)) {
            throw new Error(localize(host._hass, en_default2, "component_load_failed", { component: name }));
          }
        }
      })().catch((error) => {
        nativeComponents = void 0;
        throw error;
      });
    }
    await nativeComponents;
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/footer.js
  var footerStyles = `
  .ha-plus-footer {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 24px;
    margin-top: auto;
    padding: 4px 16px;
    border-top: 1px solid var(--divider-color, #e0e0e0);
    color: var(--secondary-text-color, #727272);
    font: 14px var(--ha-font-family-body, var(--primary-font-family, Roboto, sans-serif));
  }
  .ha-plus-footer a { color: var(--primary-color, #03a9f4); text-decoration: none; min-height: 32px; display: inline-flex; align-items: center; }
  .ha-plus-footer a:hover { text-decoration: underline; }
  .ha-plus-footer a:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 4px; }
  .ha-plus-page-body { display: flex; flex-direction: column; min-height: calc(100dvh - var(--header-height, 56px)); }
  .ha-plus-page-body > main { flex: 1; width: 100%; box-sizing: border-box; }
`;
  function appFooter({ githubUrl, documentationUrl, version } = {}) {
    const footer = el("footer", void 0, "ha-plus-footer");
    footer.append(el("style", footerStyles));
    for (const [label, href] of [["GitHub", githubUrl], ["Documentation", documentationUrl]]) {
      if (!href) continue;
      const link = el("a", label);
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      footer.append(link);
    }
    const number = el("span", version ? `v${String(version).replace(/^v/, "")}` : "");
    number.dataset.version = "";
    footer.append(number);
    return footer;
  }

  // ../../../../Users/zvikarp/.codex/worktrees/ha-plus-mobile/ha-plus-lists/node_modules/@ha-plus/ui/src/index.js
  /*! @ha-plus/ui v0.3.3 | MIT | Copyright (c) 2026 HA+ contributors | https://github.com/zvikarp/ha-plus-packages/blob/main/LICENSE */
  function panelHeader(title, { hass, narrow, actions = [], subtitle, domain, iconUrl, onRefresh, refreshing = false } = {}) {
    const header = el("header", void 0, "ha-plus-header");
    const menu = el("ha-menu-button");
    menu.hass = hass;
    menu.narrow = narrow;
    const heading = el("div", void 0, "ha-plus-header-heading");
    heading.append(el("h1", title));
    if (subtitle) heading.append(el("p", subtitle, "ha-plus-muted"));
    header.append(menu);
    if (iconUrl) {
      const logo = el("img", void 0, "ha-plus-header-icon");
      logo.src = iconUrl;
      logo.alt = "";
      header.append(logo);
    }
    header.append(heading);
    if (onRefresh) header.append(iconButton(localize(hass, {}, "common.refresh"), "mdi:refresh", onRefresh, refreshing));
    header.append(...actions);
    if (domain && hass?.user?.is_admin) {
      const settings = iconButton(localize(hass, {}, "settings"), "mdi:cog", () => navigate(header, integrationUrl(domain)));
      settings.dataset.settings = "";
      header.append(settings);
    }
    return header;
  }

  // src/lists-plus.js
  var translated = (hass) => (hass?.locale?.language || hass?.language || "").startsWith("he") ? { ...en_default, ...he_default } : en_default;
  var t = (key2, values) => localize(haContext(), translated(haContext()), key2, values);
  var LOGO_PATH = "M402.567383 25.999451C448.928314 25.999451 486.567505 63.638489 486.567505 109.999634V401.999084C486.567505 448.360291 448.928314 485.999329 402.567383 485.999329H110.567352C64.206429 485.999329 26.567226 448.360291 26.567226 401.999084V109.999634C26.567226 63.638489 64.206429 25.999451 110.567352 25.999451ZM256.567383 115.249817C178.885193 115.249817 115.817322 178.317688 115.817322 255.999329C115.817322 333.681091 178.885193 396.748962 256.567383 396.748962C334.249542 396.748962 397.317413 333.681091 397.317413 255.999329C397.317413 178.317688 334.249542 115.249817 256.567383 115.249817ZM270.665833 185.999756Q270.665833 200.077209 273.386261 207.716125Q276.697876 217.014648 286.928558 227.245117Q296.993622 237.310364 305.916382 240.487976Q313.078796 243.038513 326.567566 243.038513Q327.260132 243.038513 327.949356 243.100952Q328.63858 243.163391 329.317856 243.287537Q329.997131 243.411682 330.659882 243.596619Q331.322632 243.781555 331.96257 244.025146Q332.602509 244.268738 333.213333 244.568848Q333.824158 244.868958 334.40004 245.222778Q334.975922 245.576599 335.511337 245.980591Q336.046753 246.384583 336.536469 246.834534Q337.026215 247.284973 337.465607 247.7771Q337.904999 248.269226 338.289734 248.798706Q338.674469 249.328186 339.000916 249.889771Q339.327362 250.451355 339.592453 251.039612Q339.857544 251.627869 340.058594 252.237183Q340.259644 252.846497 340.394821 253.471008Q340.529999 254.09552 340.5979 254.729309Q340.665802 255.363098 340.665802 255.999878Q340.665802 256.636658 340.5979 257.270264Q340.529999 257.90387 340.394821 258.52832Q340.259644 259.152771 340.058594 259.762085Q339.857544 260.371399 339.592453 260.959656Q339.327362 261.547913 339.000916 262.109497Q338.674469 262.671082 338.289734 263.200562Q337.904999 263.730042 337.465607 264.22229Q337.026215 264.714539 336.536484 265.164734Q336.046753 265.614929 335.511337 266.018799Q334.975922 266.422668 334.400024 266.776184Q333.824158 267.13031 333.213333 267.43042Q332.602509 267.73053 331.96257 267.974304Q331.322632 268.218079 330.659882 268.402893Q329.997131 268.587708 329.317856 268.711975Q328.63858 268.836243 327.949356 268.898621Q327.260132 268.960999 326.567566 268.960999Q313.057953 268.960999 305.910858 271.506409Q297.004517 274.678406 286.928558 284.754456Q276.708313 294.974182 273.391327 304.288879Q270.665833 311.942322 270.665833 325.999695Q270.665924 326.636414 270.598007 327.270142Q270.53009 327.90387 270.394913 328.528381Q270.259735 329.152893 270.058655 329.762085Q269.857574 330.371277 269.59259 330.959534Q269.327606 331.547791 269.001083 332.109436Q268.674561 332.671082 268.289703 333.200134Q267.904938 333.730042 267.465561 334.222229Q267.026184 334.714417 266.536514 335.164734Q266.046844 335.615051 265.511429 336.01886Q264.976013 336.422668 264.400101 336.776428Q263.824188 337.130188 263.213409 337.430359Q262.602631 337.73053 261.962769 337.974304Q261.322906 338.218079 260.66008 338.402832Q259.997253 338.587585 259.317963 338.711792Q258.638672 338.835999 257.949448 338.898499Q257.260223 338.960999 256.567612 338.960999Q255.875 338.960999 255.18573 338.89856Q254.49646 338.836121 253.817139 338.711853Q253.137817 338.587585 252.475037 338.402832Q251.812256 338.218079 251.172394 337.974304Q250.532532 337.73053 249.921677 337.430359Q249.310822 337.130188 248.73497 336.776428Q248.159119 336.422668 247.623703 336.01886Q247.088287 335.615051 246.598541 335.164734Q246.108795 334.714417 245.669418 334.222229Q245.230042 333.730042 244.845261 333.200623Q244.46048 332.671204 244.133957 332.109497Q243.807434 331.547791 243.542419 330.959656Q243.277405 330.371521 243.076355 329.762207Q242.875305 329.152893 242.740219 328.528381Q242.605133 327.90387 242.537292 327.270142Q242.469452 326.636414 242.469391 325.999695Q242.469391 311.922302 239.748871 304.283264Q236.437347 294.984802 226.206726 284.754456Q216.141174 274.68927 207.21875 271.511658Q200.056488 268.960999 186.567657 268.960999Q185.875031 268.960999 185.185715 268.898621Q184.496399 268.836243 183.817154 268.711975Q183.137909 268.587708 182.475128 268.402893Q181.812347 268.218079 181.172409 267.974304Q180.532471 267.73053 179.921738 267.43042Q179.311005 267.13031 178.735123 266.776489Q178.159241 266.422668 177.623779 266.018799Q177.088318 265.614929 176.598663 265.164734Q176.109009 264.714539 175.669617 264.22229Q175.230225 263.730042 174.845413 263.200562Q174.460602 262.671082 174.134125 262.109497Q173.807648 261.547913 173.542572 260.959656Q173.277496 260.371399 173.076416 259.762085Q172.875336 259.152771 172.74025 258.52832Q172.605164 257.90387 172.537292 257.270264Q172.469421 256.636658 172.469421 255.999878Q172.469421 255.363098 172.537201 254.729309Q172.60498 254.09552 172.740158 253.471008Q172.875336 252.846497 173.076416 252.237183Q173.277496 251.627869 173.54248 251.039612Q173.807465 250.451355 174.133987 249.889771Q174.46051 249.328186 174.845291 248.798706Q175.230072 248.269226 175.669449 247.7771Q176.108826 247.284973 176.598526 246.834656Q177.088226 246.384338 177.623611 245.980469Q178.158997 245.576599 178.734863 245.222473Q179.310822 244.868958 179.9216 244.568848Q180.532379 244.268738 181.172302 244.024719Q181.812347 243.781311 182.475128 243.596436Q183.137909 243.41156 183.817154 243.287476Q184.496399 243.163391 185.185745 243.100891Q185.875092 243.038391 186.567657 243.038513L186.685516 243.038391Q200.108673 243.027283 207.224365 240.493103Q216.130524 237.32135 226.206635 227.245117Q236.426666 217.025635 239.743835 207.710571Q242.469391 200.056763 242.469391 185.999756Q242.469452 185.363098 242.537292 184.72934Q242.605133 184.095581 242.740219 183.471069Q242.875305 182.846558 243.076355 182.237213Q243.277405 181.627869 243.542419 181.039642Q243.807434 180.451416 244.133957 179.889893Q244.46048 179.328369 244.845261 178.798889Q245.230042 178.269409 245.669418 177.777283Q246.108795 177.285156 246.598618 176.834869Q247.08844 176.384583 247.623825 175.980591Q248.15921 175.576599 248.735016 175.2229Q249.310822 174.869202 249.921677 174.56897Q250.532532 174.268738 251.172394 174.025146Q251.812256 173.781555 252.475037 173.59668Q253.137817 173.411804 253.817139 173.287537Q254.49646 173.163269 255.18573 173.100922Q255.875 173.038574 256.567612 173.038574Q257.260223 173.038574 257.949448 173.100983Q258.638672 173.163391 259.317963 173.287598Q259.997253 173.411804 260.66008 173.59668Q261.322906 173.781555 261.962555 174.024963Q262.602631 174.268738 263.213409 174.568878Q263.824188 174.869019 264.400101 175.222809Q264.976013 175.576599 265.511429 175.980591Q266.046844 176.384583 266.536438 176.834595Q267.026184 177.285156 267.465561 177.777283Q267.904938 178.269409 268.289749 178.798889Q268.674561 179.328369 269.001083 179.889893Q269.327606 180.451416 269.59259 181.039642Q269.857574 181.627869 270.058655 182.237213Q270.259735 182.846558 270.394913 183.471069Q270.53009 184.095581 270.598007 184.72934Q270.665924 185.363098 270.665833 185.999756Z";
  window.customIcons = window.customIcons || {};
  window.customIcons["lists-plus"] = {
    getIcon: async (name) => name === "logo" ? { path: LOGO_PATH, viewBox: "0 0 513 512" } : void 0
  };
  function selectField(name, label, choices) {
    return {
      name,
      label,
      selector: { select: { mode: "dropdown", options: choices } }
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
      { name: "tags", label: t("tags"), selector: { text: { multiple: true } } }
    ];
    if (scope === "item") {
      schema.push({
        name: "assignee",
        label: t("assigned_to"),
        selector: { entity: { domain: "person", include_entities: people.map((person) => person.id) } }
      });
    }
    for (const field of list.fields.filter((field2) => field2.scope === scope)) {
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
    const data = { group: metadata.group || "", tags: [...metadata.tags || []] };
    if (scope === "item" && metadata.assignee) data.assignee = metadata.assignee;
    for (const field of list.fields.filter((field2) => field2.scope === scope)) {
      const value = metadata.properties?.[field.id];
      if (value !== void 0) {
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
    for (const field of list.fields.filter((field2) => field2.scope === scope)) {
      const value = data[`property_${field.id}`];
      if (value === void 0 || value === null || value === "" || field.type === "boolean" && value === "unset") continue;
      result.properties[field.id] = field.type === "boolean" ? value === "true" : value;
    }
    return result;
  }
  var ListsView = class extends HTMLElement {
    _t(key2, values) {
      return localize(this._hass, translated(this._hass), key2, values);
    }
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
      this.shadowRoot.querySelectorAll("ha-form").forEach((form) => {
        form.hass = value;
      });
      if (!this.isConnected) return;
      if (!previous) {
        this._connect();
        return;
      }
      const changed = Object.keys(value.states).some((id) => id.startsWith("todo.") && value.states[id] !== previous.states[id]) || Object.keys(previous.states).some((id) => id.startsWith("todo.") && !value.states[id]);
      if (changed) this._refresh();
      else if (previous.locale !== value.locale && !this._editor && !this._busy && !this.shadowRoot.activeElement) this._render();
    }
    set narrow(value) {
      this._narrow = value;
      const menu = this.shadowRoot?.querySelector("ha-menu-button");
      if (menu) menu.narrow = value;
    }
    setConfig(config) {
      this._config = config;
    }
    getCardSize() {
      return 6;
    }
    connectedCallback() {
      if (this._hass) this._connect();
    }
    _connect() {
      if (this._timer) return;
      this._loadComponents();
      this._refresh();
      this._timer = setInterval(() => {
        if (!this.ownerDocument.hidden) this._refresh();
      }, 15e3);
      const epoch = this._epoch;
      this._hass.connection?.subscribeEvents(() => this._refresh(), "lists_plus_updated").then((unsubscribe) => {
        if (epoch !== this._epoch || !this.isConnected) unsubscribe();
        else this._unsubscribe = unsubscribe;
      }).catch(() => {
      });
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
      this._speech?.abort();
      this._speech = null;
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
          const created = data.lists.find((list) => list.name === this._pendingList.name && !this._pendingList.ids.has(list.id));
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
        if (this._editor === editor) {
          this._error = error.message || this._t("capture_browser_lock");
          this._render();
        }
      } finally {
        storage?.close();
      }
    }
    async _captureSave(list, summaries, resume = false, abandon = false) {
      if (this._busy) return;
      this._setBusy(true);
      try {
        if (!this._data.user_id) throw new Error(this._t("capture_browser_lock"));
        const storage = await openCaptureStorage();
        try {
          const queue = await CaptureQueue.load(storage, this._data.user_id);
          if (abandon) await queue.abandon((request) => this._hass.callWS(request));
          if (!resume && !abandon) await queue.stage(list.id, summaries);
          await queue.flush((request) => this._hass.callWS(request));
        } finally {
          storage.close();
        }
        this._editor = null;
        this._error = "";
        this._busy = false;
        await this._refresh();
        this._render();
        showToast(this, this._t("capture_saved"));
      } catch (error) {
        this._error = error.message || this._t("capture_retry");
        this._busy = false;
        this._render();
        if (this._editor?.type === "capture") this._loadCapture(this._editor);
      }
    }
    async _reminderSave(list, rule, existing) {
      if (this._busy) return;
      this._setBusy(true);
      try {
        await this._hass.callWS({
          type: "lists_plus/reminder",
          list_id: list.id,
          rule_id: existing?.id || operationId(),
          revision: existing?.revision || 0,
          rule
        });
        this._editor = null;
        this._error = "";
        this._busy = false;
        await this._refresh();
        this._render();
      } catch (error) {
        this._busy = false;
        this._error = error.message;
        this._render();
      }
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
        flow = await this._hass.callApi("POST", "config/config_entries/flow", {
          handler: "local_todo",
          show_advanced_options: false
        });
        if (flow.type !== "form" || flow.step_id !== "user") {
          throw new Error(this._t("list_creation_failed"));
        }
        flow = await this._hass.callApi("POST", `config/config_entries/flow/${flow.flow_id}`, {
          todo_list_name: name
        });
        if (flow.type !== "create_entry") {
          const message = flow.reason === "already_configured" ? "list_already_exists" : "list_creation_failed";
          throw new Error(this._t(message));
        }
        this._pendingList = { name, ids: new Set(this._data.lists.map((list) => list.id)) };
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
          this._hass.callApi("DELETE", `config/config_entries/flow/${flow.flow_id}`).catch(() => {
          });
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
      this._speech?.abort();
      this._speech = null;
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
      const frame = el("div", void 0, compact ? "compact" : "");
      const header = panelHeader("HA+ Lists", {
        hass: this._hass,
        narrow: this._narrow,
        domain: "lists_plus",
        iconUrl: "/lists_plus/icon.png",
        onRefresh: () => this._refresh(),
        refreshing: this._busy
      });
      header.classList.add("toolbar");
      frame.append(header);
      const lists = (this._data?.lists || []).filter((list) => !this._config?.entity || list.entity_id === this._config.entity);
      if (!lists.some((list) => list.id === this._selected)) this._selected = lists[0]?.id;
      const canCreate = this._data?.admin && !this._config?.entity;
      const main = el("main", void 0, "ha-plus-collection-layout");
      const nav = el("nav", void 0, "ha-plus-collection-nav");
      nav.setAttribute("aria-label", this._t("to_do_lists"));
      const items = el("div", void 0, "ha-plus-collection-items");
      const groups = [...new Set(lists.map((list) => list.metadata.group || "Ungrouped"))].sort();
      for (const group of groups) {
        items.append(el("h2", group));
        for (const list of lists.filter((list2) => (list2.metadata.group || "Ungrouped") === group)) {
          const choose = el("button", void 0, "list-button ha-plus-collection-item");
          choose.type = "button";
          choose.disabled = this._busy;
          choose.setAttribute("aria-current", list.id === this._selected ? "page" : "false");
          choose.addEventListener("click", () => this._selectList(list.id));
          choose.append(icon("mdi:clipboard-list-outline"), el("span", list.name, "ha-plus-collection-name"));
          const count = list.items.filter((item) => item.status !== "completed").length;
          const countLabel = el("span", list.error ? this._t("unavailable") : formatNumber(this._hass, count), "ha-plus-collection-count");
          countLabel.setAttribute("aria-label", list.error ? this._t("unavailable") : `${count} remaining`);
          choose.append(countLabel);
          items.append(choose);
        }
      }
      nav.append(items);
      if (canCreate) {
        const actions = el("div", void 0, "ha-plus-collection-create");
        actions.append(this._createButton("create-list"));
        nav.append(actions);
      }
      const body = el("div", void 0, "ha-plus-collection-body");
      const mobile = el("div", void 0, "ha-plus-collection-mobile");
      mobile.hidden = lists.length <= 1 && !canCreate;
      if (lists.length > 1) {
        const label = el("label", this._t("to_do_lists"));
        label.htmlFor = "list-navigation";
        const picker = el("select");
        picker.id = label.htmlFor;
        picker.disabled = this._busy;
        for (const group of groups) {
          const choices = el("optgroup");
          choices.label = group;
          for (const list of lists.filter((list2) => (list2.metadata.group || "Ungrouped") === choices.label)) {
            const option = el("option", list.name);
            option.value = list.id;
            option.selected = list.id === this._selected;
            choices.append(option);
          }
          picker.append(choices);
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
        const empty = el("ha-card");
        const description = el("div", void 0, "empty");
        description.append(el("h2", this._t("no_to_do_lists")), el("p", this._t("create_a_list_with_local_to_do_or_connect_another_to_do_provider")));
        const link = el("a", this._t("open_integrations"));
        link.href = "/config/integrations";
        description.append(link);
        empty.append(description);
        content.className = "content";
        content.append(empty);
      } else content.append(this._list(lists.find((list) => list.id === this._selected)));
      body.append(content);
      if (!compact) body.append(appFooter({
        githubUrl: "https://github.com/zvikarp/ha-plus-lists",
        documentationUrl: "https://github.com/zvikarp/ha-plus-lists#readme",
        version: this._panel?.config?.version
      }));
      main.append(nav, body);
      frame.append(main);
      root.replaceChildren(el("style", collectionStyles), frame);
      if (this._editor) root.append(this._dialog());
    }
    _list(list) {
      const content = el("section", void 0, "content");
      const card = el(this._config ? "ha-card" : "section");
      const heading = el("div", void 0, "card-header");
      heading.append(el("h2", list.name));
      const filters = iconButton(this._t("filter_items"), "mdi:filter-variant", () => {
        this._showFilters = !this._showFilters;
        this._render();
      });
      filters.selected = Boolean(this._showFilters);
      const settings = iconButton(this._t("list_settings"), "mdi:dots-vertical", () => this._open({ type: "list", list }), !list.can_edit);
      settings.dataset.focus = "settings";
      heading.append(filters, settings);
      card.append(heading);
      const annotations = el("div", void 0, "list-metadata");
      this._annotations(annotations, list.metadata, list, "list");
      if (annotations.childNodes.length) card.append(annotations);
      if (list.error || !list.can_edit) {
        const notice = el("ha-alert", list.error || this._t("you_have_read_only_access_to_this_list"), "notice");
        notice.setAttribute("alert-type", list.error ? "warning" : "info");
        card.append(notice);
      }
      if (this._showFilters) {
        const tagChoices = [...new Set(list.items.flatMap((item) => item.metadata.tags || []))].sort().map((tag) => [`tag:${tag}`, tag]);
        const filterForm = nativeForm(this._hass, [
          { name: "search", label: this._t("search_items"), selector: { text: {} } },
          { name: "", type: "grid", schema: [
            selectField("tag", "Tag", options([["all", this._t("all_tags")], ...tagChoices])),
            selectField("person", "Assigned to", options([["all", this._t("anyone")], ["unassigned", this._t("unassigned")], ...this._data.people.map((person) => [person.id, person.name])]))
          ] }
        ], {
          search: this._filter.search,
          tag: this._filter.tag ? `tag:${this._filter.tag}` : "all",
          person: this._filter.person || "all"
        }, (data) => {
          this._filter = {
            search: data.search || "",
            tag: data.tag?.startsWith("tag:") ? data.tag.slice(4) : "",
            person: data.person === "all" ? "" : data.person || ""
          };
          this._renderItems(list);
        });
        const filterContainer = el("div", void 0, "filters");
        filterContainer.append(filterForm);
        card.append(filterContainer);
      }
      if (feature(list, 1)) {
        const form = el("form", void 0, "add");
        const input = nativeTextField(this._t("add_an_item"), this._newItem || "", (value) => {
          this._newItem = value;
        });
        input.maxLength = 1e3;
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
        form.append(
          input,
          iconButton(this._t("add_item"), "mdi:plus", add),
          iconButton(this._t("bulk_capture"), "mdi:playlist-plus", () => this._open({ type: "capture", list, raw: this._newItem || "" }))
        );
        card.append(form);
      }
      if (this._data.reminders_version === 1) card.append(actionButton(this._t("reminders"), () => this._open({ type: "reminders", list })));
      const items = el("div", void 0, "items");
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
        const searchable = [item.summary, metadata.group, ...metadata.tags || [], ...Object.values(metadata.properties || {})].join(" ").toLowerCase();
        return searchable.includes(this._filter.search.toLowerCase()) && (!this._filter.tag || metadata.tags?.includes(this._filter.tag)) && (!this._filter.person || (this._filter.person === "unassigned" ? !metadata.assignee : metadata.assignee === this._filter.person));
      });
      if (!visible.length) container.append(el("p", list.items.length ? this._t("no_items_match_your_filters") : this._t("no_items_yet"), "empty"));
      for (const completed of [false, true]) {
        const items = visible.filter((item) => item.status === "completed" === completed);
        if (!items.length) continue;
        container.append(el("h3", completed ? this._t("completed") : this._t("to_do"), "section-title"));
        for (const group of [...new Set(items.map((item) => item.metadata.group || ""))].sort()) {
          if (group) container.append(el("h4", group, "group-title"));
          for (const item of items.filter((item2) => (item2.metadata.group || "") === group)) container.append(this._item(list, item));
        }
      }
    }
    _annotations(parent, metadata, list, scope) {
      const details = el("div", void 0, "metadata");
      for (const tag of metadata.tags || []) details.append(el("span", tag, "tag"));
      if (metadata.assignee) {
        const person = el("span");
        person.append(icon("mdi:account-outline"), el("span", this._data.people.find((item) => item.id === metadata.assignee)?.name || this._t("person_unavailable")));
        details.append(person);
      }
      for (const field of list.fields.filter((field2) => field2.scope === scope)) {
        const value = metadata.properties?.[field.id];
        if (value === void 0) continue;
        let display = String(value);
        if (field.type === "area") display = this._data.areas.find((area) => area.id === value)?.name || this._t("area_unavailable");
        if (field.type === "boolean") display = value ? this._t("yes") : this._t("no");
        details.append(el("span", `${field.name}: ${display}`));
      }
      if (details.childNodes.length) parent.append(details);
    }
    _item(list, item) {
      const row = el("div", void 0, `item${item.status === "completed" ? " completed" : ""}`);
      const check = el("ha-checkbox");
      check.checked = item.status === "completed";
      check.disabled = !feature(list, 4);
      check.ariaLabel = `${check.checked ? this._t("reopen") : this._t("complete")} ${item.summary}`;
      check.addEventListener("change", () => this._run(list, "complete_item", { uid: item.uid, completed: check.checked }));
      const open = () => this._open({ type: "item", list, item }, item.uid);
      const body = el("div", void 0, "item-body");
      const name = el("button", item.summary, "item-name");
      name.type = "button";
      name.disabled = !list.can_edit || Boolean(list.error);
      name.addEventListener("click", open);
      body.append(name);
      this._annotations(body, item.metadata, list, "item");
      if (item.due) body.append(el("div", this._t("due", { value1: formatDateTime(this._hass, item.due, { timeStyle: void 0 }) }), "details"));
      if (item.description) body.append(el("div", item.description, "details"));
      const edit = iconButton(this._t("edit", { value1: item.summary }), "mdi:pencil", open, !list.can_edit || Boolean(list.error));
      edit.dataset.focus = item.uid;
      row.append(check, body, edit);
      return row;
    }
    _dialog() {
      const editor = this._editor;
      const list = editor.list;
      const dialog = el("ha-dialog", void 0, "dialog");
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
      const body = el("div", void 0, "dialog-content");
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
        const input = el("textarea");
        input.value = editor.raw || "";
        input.rows = 5;
        input.style.cssText = "box-sizing:border-box;width:100%;font:inherit;color:inherit;background:var(--card-background-color);border:1px solid var(--divider-color);padding:12px";
        input.setAttribute("aria-label", this._t("bulk_capture"));
        input.addEventListener("input", () => {
          editor.raw = input.value;
          editor.entries = null;
        });
        form.append(input);
        const suggestions = el("div");
        for (const value of list.suggestions || []) suggestions.append(actionButton(value.summary, () => {
          editor.raw = `${input.value.trim()}${input.value.trim() ? "\n" : ""}${captureInput(value.summary)}`;
          editor.entries = null;
          this._render();
        }));
        form.append(suggestions);
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (Recognition) form.append(actionButton(this._t("dictate_items"), () => {
          this._speech?.abort();
          const speech = new Recognition();
          this._speech = speech;
          speech.lang = this._hass.locale?.language || navigator.language;
          speech.onresult = (event) => {
            if (this._editor !== editor) return;
            editor.raw = `${input.value.trim()}${input.value.trim() ? "\n" : ""}${event.results[0][0].transcript}`;
            editor.entries = null;
            this._render();
          };
          speech.onerror = () => {
            this._error = this._t("dictation_unavailable");
            this._render();
          };
          try {
            speech.start();
          } catch (_) {
            this._error = this._t("dictation_unavailable");
            this._render();
          }
        }));
        if (editor.entries) {
          form.append(el("p", this._t("capture_review")));
          editor.entries.forEach((entry, index) => {
            const row = el("div");
            const check = el("input");
            check.setAttribute("aria-label", entry.summary);
            check.type = "checkbox";
            check.checked = entry.selected;
            check.addEventListener("change", () => {
              editor.entries[index].selected = check.checked;
            });
            const name = el("input");
            name.value = entry.summary;
            name.required = true;
            name.maxLength = 2e3;
            name.setAttribute("aria-label", this._t("item_name"));
            name.addEventListener("input", () => {
              entry.summary = name.value;
            });
            row.append(check, name);
            if (entry.duplicate) row.append(el("span", this._t("likely_duplicate")));
            form.append(row);
          });
        }
        if (editor.pending?.length) {
          for (const operation of editor.pending) {
            const name = this._data.lists.find((value) => value.id === operation.list_id)?.name || operation.list_id;
            form.append(el("p", `${name} \xB7 ${operation.payload.summary}${operation.status ? ` \xB7 ${operation.status}` : ""}`));
          }
          form.append(el("p", this._t("capture_retry")), actionButton(this._t("resume_capture"), () => this._captureSave(list, [], true)));
          if (editor.pending[0].status) form.append(actionButton(this._t("abandon_capture_item"), () => {
            if (window.confirm(this._t("capture_abandon_confirm"))) this._captureSave(list, [], true, true);
          }));
        }
        save = () => {
          if (!editor.entries) {
            const values = parseCapture(input.value);
            if (!values.length || values.length > 100 || values.some((value) => [...value].length > 1e3)) {
              this._error = this._t("capture_limit");
              this._render();
              return;
            }
            editor.raw = input.value;
            editor.entries = values.map((summary, index) => {
              const duplicate = list.items.some((item) => item.status !== "completed" && likelyDuplicate(summary, item.summary)) || values.slice(0, index).some((value) => likelyDuplicate(summary, value));
              return { summary, duplicate, selected: !duplicate };
            });
            this._render();
            return;
          }
          const selected = editor.entries.filter((entry) => entry.selected).map((entry) => entry.summary);
          if (!selected.length) {
            this._error = this._t("capture_select");
            this._render();
            return;
          }
          this._captureSave(list, selected);
        };
      } else if (editor.type === "reminders") {
        form.append(el("p", this._t("reminder_owned")));
        if (!this._data.admin) form.append(el("p", this._t("reminder_admin")));
        for (const rule of list.reminders || []) {
          const item = list.items.find((item2) => item2.uid === rule.uid);
          form.append(actionButton(`${this._t(`reminder_${rule.kind}`)} \xB7 ${item?.summary || rule.zone_id || ""} \xB7 ${rule.due ? formatDateTime(this._hass, rule.due) : ""}`, () => this._open({ type: "reminder", list, rule }), !this._data.admin));
          if (rule.error) form.append(el("p", `${this._t("reminder_delivery_review")} ${rule.error}`));
        }
        if (this._data.admin) form.append(actionButton(this._t("add_reminder"), () => this._open({ type: "reminder", list })));
        save = () => this._close();
      } else if (editor.type === "reminder") {
        const existing = editor.rule;
        editor.ruleId ||= existing?.id || operationId();
        const draft = editor.draft ||= {
          kind: existing?.kind || "due",
          uid: existing?.uid || list.items[0]?.uid,
          due: existing?.due || new Date(Date.now() + 36e5).toISOString(),
          interval_days: existing?.interval_days || 1,
          repeat_minutes: existing?.repeat_minutes || 0,
          person_id: existing?.person_id,
          zone_id: existing?.zone_id,
          notify_service: existing?.notify_service || "persistent_notification.create",
          enabled: existing?.enabled ?? true
        };
        form.append(el("p", this._t("reminder_owned")));
        const picker = (label, value, choices, change) => {
          const wrapper = el("label", label);
          const select = el("select");
          select.setAttribute("aria-label", label);
          const placeholder = el("option", this._t("choose_value"));
          placeholder.value = "";
          select.append(placeholder);
          for (const [id, name] of choices) {
            const option = el("option", name);
            option.value = id;
            option.selected = id === value;
            select.append(option);
          }
          select.required = true;
          select.addEventListener("change", () => change(select.value));
          wrapper.append(select);
          form.append(wrapper);
        };
        picker(this._t("reminder_type"), draft.kind, ["due", "recurring", "location"].map((kind) => [kind, this._t(`reminder_${kind}`)]), (value) => {
          draft.kind = value;
          this._render();
        });
        if (draft.kind === "location") {
          picker(this._t("person"), draft.person_id, this._data.people.map((value) => [value.id, value.name]), (value) => {
            draft.person_id = value;
          });
          picker(this._t("zone"), draft.zone_id, (this._data.reminder_options?.zones || []).map((value) => [value.id, value.name]), (value) => {
            draft.zone_id = value;
          });
          form.append(el("p", this._t("reminder_location_help")));
        } else {
          picker(this._t("item_name"), draft.uid, list.items.map((value) => [value.uid, `${value.summary} \xB7 ${value.uid}`]), (value) => {
            draft.uid = value;
          });
          const date = el("input");
          date.type = "datetime-local";
          date.required = true;
          const local = new Date(draft.due);
          date.value = new Date(local.getTime() - local.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
          date.setAttribute("aria-label", this._t("reminder_date"));
          date.addEventListener("change", () => {
            if (date.value) draft.due = new Date(date.value).toISOString();
          });
          form.append(date);
          form.append(el("p", this._t("reminder_timezone")));
          if (draft.kind === "recurring") {
            const interval = el("input");
            interval.type = "number";
            interval.min = 1;
            interval.max = 365;
            interval.required = true;
            interval.value = draft.interval_days;
            interval.setAttribute("aria-label", this._t("recurrence_days"));
            interval.addEventListener("input", () => {
              draft.interval_days = Number(interval.value);
            });
            form.append(el("label", this._t("recurrence_days")), interval, el("p", this._t("recurring_help")));
          }
          picker(this._t("repeat_until_complete"), String(draft.repeat_minutes), [0, 15, 30, 60, 1440].map((value) => [String(value), value ? `${value} min` : this._t("reminder_once")]), (value) => {
            draft.repeat_minutes = Number(value);
          });
        }
        picker(this._t("notification_target"), draft.notify_service, (this._data.reminder_options?.notifications || []).map((value) => [value, value]), (value) => {
          draft.notify_service = value;
        });
        const enabled = el("input");
        enabled.type = "checkbox";
        enabled.checked = draft.enabled;
        enabled.addEventListener("change", () => {
          draft.enabled = enabled.checked;
        });
        const enabledLabel = el("label", this._t("reminder_enabled"));
        enabledLabel.append(enabled);
        form.append(enabledLabel);
        if (existing) form.append(actionButton(this._t("delete_reminder"), () => {
          if (window.confirm(this._t("delete_reminder"))) this._reminderSave(list, null, existing);
        }));
        save = () => {
          if (form.reportValidity && !form.reportValidity()) return;
          const rule = { kind: draft.kind, enabled: draft.enabled, notify_service: draft.notify_service };
          if (draft.kind === "location") Object.assign(rule, { person_id: draft.person_id, zone_id: draft.zone_id });
          else Object.assign(rule, { uid: draft.uid, due: draft.due, repeat_minutes: draft.repeat_minutes, ...draft.kind === "recurring" ? { interval_days: draft.interval_days } : {} });
          this._reminderSave(list, rule, { id: editor.ruleId, revision: existing?.revision || 0 });
        };
      } else if (editor.type === "create_list") {
        let name = editor.name || "";
        form.append(el("p", this._t("create_list_description")));
        form.append(nativeForm(this._hass, [{ name: "name", label: this._t("list_name"), required: true, selector: { text: {} } }], { name }, (data) => {
          editor.name = name = data.name;
        }));
        save = () => this._createList(name);
      } else if (editor.type === "item" || editor.type === "list") {
        const scope = editor.type;
        const metadata = scope === "item" ? editor.item.metadata : list.metadata;
        let draft = metadataFormData(metadata, list, scope);
        if (scope === "item") {
          form.append(el("p", editor.item.summary));
          if (feature(list, 4)) form.append(actionButton(this._t("rename"), () => this._open({ type: "rename", list, item: editor.item }, editor.item.uid)));
        }
        const fields = nativeForm(this._hass, metadataSchema(list, scope, this._data.people), draft, (data) => {
          draft = data;
        });
        fields.setAttribute("autofocus", "");
        form.append(fields);
        save = () => {
          const value = metadataFromForm(draft, list, scope);
          this._run(list, scope === "item" ? "set_item" : "set_list", scope === "item" ? { uid: editor.item.uid, metadata: value } : value);
        };
        if (scope === "list") {
          form.append(el("h3", this._t("custom_fields")), el("p", this._t("add_quantity_price_area_or_other_fields_to_items_or_the_list"), "muted"));
          for (const field of list.fields) {
            const row = el("div", void 0, "field-row");
            const description = el("div", void 0, "field-description");
            description.append(el("span", field.name), el("small", `${field.scope} \xB7 ${field.type}`));
            row.append(description);
            if (this._data.admin) row.append(iconButton(this._t("delete", { value1: field.name }), "mdi:delete", () => this._open({
              type: "confirm",
              list,
              action: "delete_field",
              payload: { id: field.id },
              message: this._t("delete_and_all_its_values_from_this_list_and_its_items", { value1: field.name })
            })));
            form.append(row);
          }
          if (this._data.admin) form.append(actionButton(this._t("add_custom_field"), () => this._open({ type: "field", list })));
          form.append(el("p", this._t("save_your_changes_before_changing_field_definitions"), "muted"));
        } else if (feature(list, 2)) {
          form.append(actionButton(this._t("delete_item"), () => this._open({
            type: "confirm",
            list,
            action: "delete_item",
            payload: { uid: editor.item.uid },
            message: this._t("delete_from_the_original_home_assistant_list", { value1: editor.item.summary })
          }, editor.item.uid), false, "danger"));
        }
      } else if (editor.type === "field") {
        let draft = { id: "", name: "", type: "text", scope: "item" };
        form.append(nativeForm(this._hass, [
          { name: "name", label: this._t("name"), required: true, selector: { text: {} } },
          { name: "id", label: this._t("id"), helper: this._t("lowercase_letters_numbers_and_underscores_such_as_quantity"), required: true, selector: { text: {} } },
          selectField("type", this._t("type"), options([["text", this._t("text")], ["number", this._t("number")], ["boolean", this._t("yes_no")], ["area", this._t("home_assistant_area")]])),
          selectField("scope", this._t("applies_to"), options([["item", this._t("each_item")], ["list", this._t("the_list")]]))
        ], draft, (data) => {
          draft = data;
        }));
        save = () => this._run(list, "add_field", draft);
      } else if (editor.type === "rename") {
        let draft = { summary: editor.item.summary };
        form.append(nativeForm(this._hass, [{ name: "summary", label: this._t("item_name"), required: true, selector: { text: {} } }], draft, (data) => {
          draft = data;
        }));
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
        const footer = el("div", void 0, "dialog-footer");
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
  };
  customElements.define("lists-plus-panel", class extends ListsView {
  });
  customElements.define("lists-plus-card", class extends ListsView {
  });
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "lists-plus-card", name: "HA+ Lists", description: t("existing_to_do_lists_with_groups_tags_fields_and_assignments") });
})();
