const priorityPlans = new Map([
  ["do", "Do today"],
  ["schedule", "Schedule"],
  ["delegate", "Delegate"],
  ["drop", "Drop"],
]);

function priorityTaskField(caseId, task) {
  const field = element("div", undefined, "field priority-task");
  const label = element("label", task.label);
  const context = element("p", task.context, "priority-task-context");
  const cost = element("p", `${task.todayMinutes} min if you do it today`, "priority-task-cost");
  const select = element("select", undefined, "select");
  const placeholder = element("option", "Choose an action");
  const id = `${caseId}-${task.id}`;
  label.htmlFor = id;
  context.id = `${id}-context`;
  cost.id = `${id}-cost`;
  select.id = id;
  select.required = true;
  select.dataset.priorityTask = task.id;
  select.setAttribute("aria-describedby", `${context.id} ${cost.id}`);
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.defaultSelected = true;
  select.append(placeholder);
  for (const [value, name] of priorityPlans) {
    const option = element("option", name);
    option.value = value;
    select.append(option);
  }
  field.append(label, context, cost, select);
  return {field, select, task};
}

function appendPriorityResult(list, {select, task}) {
  const item = element("li");
  const plan = priorityPlans.get(select.value);
  const casePlan = priorityPlans.get(task.expected);
  const comparison = plan === casePlan ? `Both plans use ${casePlan}.` : `You chose ${plan}. The case uses ${casePlan}.`;
  item.append(element("strong", task.label), element("p", `${comparison} ${task.reason}`));
  list.append(item);
}

function mountEisenhowerSmartPlayground(slot, record) {
  const {capacityMinutes, tasks, goals, expectedGoal, baseline, trial} = record.fixture;
  slot.classList.add("priority-playground");
  const intro = playgroundIntro(slot, record, "Eisenhower & SMART · Fictional volunteer center", "What fits in two hours?",
    "Help people finish signup on their phones. Decide what the coordinator should do today and how to measure success on Friday. Wednesday’s developer time is separate.");

  const form = element("form", undefined, "priority-form");
  const taskSection = element("fieldset", undefined, "priority-fieldset");
  const budget = element("div", undefined, "priority-budget case-playground-result");
  const remaining = element("p", undefined, "case-playground-outcome");
  remaining.setAttribute("aria-hidden", "true");
  const budgetText = element("p");
  budgetText.dataset.priorityBudget = "";
  budgetText.setAttribute("role", "status");
  const bar = element("div", undefined, "priority-budget-bar");
  bar.setAttribute("aria-hidden", "true");
  const fill = element("span");
  bar.append(fill);
  budget.append(remaining, budgetText, bar);
  const taskGrid = element("div", undefined, "priority-task-grid");
  const fields = tasks.map(task => priorityTaskField(record.id, task));
  taskGrid.append(...fields.map(({field}) => field));
  taskSection.append(element("legend", "Sort the four requests"), budget, taskGrid);

  const goalSection = element("fieldset", undefined, "priority-fieldset");
  const choices = element("div", undefined, "priority-goal-choices");
  const goalName = `${record.id}-goal`;
  for (const goal of goals) {
    const label = element("label");
    const input = element("input");
    input.type = "radio";
    input.name = goalName;
    input.value = goal.id;
    input.required = true;
    input.dataset.priorityGoal = goal.id;
    label.append(input, element("span", goal.label));
    choices.append(label);
  }
  goalSection.append(element("legend", "Choose the Friday measure"), choices);

  const buttons = element("div", undefined, "case-playground-controls priority-buttons");
  const compare = element("button", "Compare with the case", "btn btn-primary");
  compare.type = "submit";
  compare.dataset.priorityCompare = "";
  const reset = element("button", "Reset scenario", "btn case-playground-reset");
  reset.type = "button";
  reset.dataset.priorityReset = "";
  buttons.append(compare, reset);
  form.append(taskSection, goalSection, buttons);

  const result = element("div", undefined, "case-playground-run priority-result");
  result.dataset.priorityResult = "";
  result.hidden = true;
  const resultTitle = element("h5", "How the team handled it");
  resultTitle.tabIndex = -1;
  const budgetComparison = element("p", undefined, "priority-metric");
  const plan = element("ul", undefined, "priority-plan");
  const metricFeedback = element("p", undefined, "priority-metric");
  const observed = element("p", undefined, "callout priority-observed");
  observed.append(element("strong", "Fictional trial "), `${baseline.completed} of ${baseline.total} people completed signup unaided at baseline. ${trial.completed} of ${trial.total} did so after the form fix.`);
  result.append(resultTitle, budgetComparison, plan, metricFeedback, observed);
  slot.append(intro, form, result);

  const caseMinutes = tasks.reduce((minutes, task) => minutes + (task.expected === "do" ? task.todayMinutes : 0), 0);
  function renderBudget() {
    const planned = fields.reduce((minutes, {select, task}) => minutes + (select.value === "do" ? task.todayMinutes : 0), 0);
    const difference = capacityMinutes - planned;
    const explanation = difference < 0 ? `${Math.abs(difference)} minutes over budget.` : `${difference} minutes left.`;
    const message = `${planned} of ${capacityMinutes} minutes planned for today. ${explanation}`;
    if (budgetText.textContent !== message) {
      remaining.textContent = difference < 0 ? `${-difference} min over` : `${difference} min left`;
      const detail = element("span", ` ${explanation}`, "case-playground-status");
      budgetText.replaceChildren(`${planned} of ${capacityMinutes} minutes planned for today.`, detail);
    }
    budgetComparison.textContent = `Your plan uses ${planned} minutes today. ${explanation} The case uses ${caseMinutes} minutes.`;
    budget.classList.toggle("priority-budget-over", difference < 0);
    fill.style.width = `${Math.min(planned / capacityMinutes, 1) * 100}%`;
  }

  function renderResult() {
    plan.replaceChildren();
    for (const field of fields) appendPriorityResult(plan, field);
    const chosen = goals.find(goal => goal.id === form.elements[goalName].value);
    const recommended = goals.find(goal => goal.id === expectedGoal);
    metricFeedback.replaceChildren(element("strong", "Your Friday measure "), chosen.reason);
    if (chosen !== recommended) metricFeedback.append(` ${recommended.reason}`);
  }

  form.addEventListener("change", () => {
    renderBudget();
    if (!result.hidden) renderResult();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    renderResult();
    result.hidden = false;
    resultTitle.focus();
  });
  reset.addEventListener("click", () => {
    form.reset();
    result.hidden = true;
    renderBudget();
    fields[0].select.focus();
  });
  renderBudget();
}
