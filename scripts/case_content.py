"""Validate the Atlas case authoring contract before a release is built."""

import re
from urllib.parse import urlsplit


def build_goalcard_anchors(records, goalcards, card_type, prefix):
    anchors = {}
    used_ids = set()
    for card in goalcards:
        if card["record_type"] != card_type:
            continue
        title, anchor = card["title"], card["goalcard_id"]
        if title in anchors or anchor in used_ids or not re.fullmatch(re.escape(prefix) + r"[a-z0-9-]+", anchor):
            raise ValueError(f"Invalid or duplicate {card_type} anchor for {title}: {anchor}")
        anchors[title] = anchor
        used_ids.add(anchor)
    names = [record["name"] for record in records]
    if len(names) != len(set(names)) or set(names) != anchors.keys():
        raise ValueError(f"Catalog names must match the {card_type} GoalCards for stable links.")
    return anchors


def build_method_anchors(methods, goalcards):
    return build_goalcard_anchors(methods, goalcards, "method", "gc_method_")


def require_object(value, path):
    if not isinstance(value, dict):
        raise ValueError(f"{path} must be an object.")
    return value


def require_text(value, path):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{path} must be non-empty text.")


def require_integer(value, path, minimum):
    if type(value) is not int or not minimum <= value <= 2**53 - 1:
        raise ValueError(f"{path} must be a safe integer of at least {minimum}.")
    return value


def validate_integer_control(controls, preset, key, path, minimum):
    control_path = f"{path}.controls.{key}"
    control = require_object(controls.get(key), control_path)
    require_text(control.get("label"), f"{control_path}.label")
    low = require_integer(control.get("min"), f"{control_path}.min", minimum)
    high = require_integer(control.get("max"), f"{control_path}.max", low)
    selected = require_integer(preset.get(key), f"{path}.preset.{key}", minimum)
    if not low <= selected <= high:
        raise ValueError(f"{path}.preset.{key} must fall inside the control range.")
    return high


def validate_flow(case, path):
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    days = require_integer(fixture.get("days"), f"{path}.fixture.days", 1)
    arrivals = require_integer(fixture.get("arrivalDays"), f"{path}.fixture.arrivalDays", 0)
    per_day = require_integer(fixture.get("arrivalsPerDay"), f"{path}.fixture.arrivalsPerDay", 0)
    require_integer(fixture.get("draftCapacity"), f"{path}.fixture.draftCapacity", 0)
    if arrivals > days or arrivals * per_day > 2**53 - 1:
        raise ValueError(f"{path}.fixture has arrivals outside the model's time or ID range.")

    controls = require_object(case.get("controls"), f"{path}.controls")
    baseline = require_object(case.get("baseline"), f"{path}.baseline")
    preset = require_object(case.get("preset"), f"{path}.preset")
    for key, minimum in (("wipLimit", 1), ("reviewCapacity", 0)):
        validate_integer_control(controls, preset, key, path, minimum)
        require_integer(baseline.get(key), f"{path}.baseline.{key}", minimum)

    if "board" in case:
        board = require_object(case["board"], f"{path}.board")
        day = require_integer(board.get("day"), f"{path}.board.day", 1)
        if day > days:
            raise ValueError(f"{path}.board.day exceeds the simulation window.")
        notes = require_object(board.get("annotations"), f"{path}.board.annotations")
        for stage in ("waiting", "drafting", "review", "finished"):
            require_text(notes.get(stage), f"{path}.board.annotations.{stage}")


def validate_times(values, path, maximum, *, strict=False):
    if not isinstance(values, list):
        raise ValueError(f"{path} must be a list of times.")
    if strict and not values:
        raise ValueError(f"{path} must have at least one opening.")
    previous = -1
    for value in values:
        minute = require_integer(value, path, 0)
        if minute > maximum or minute < previous or (strict and minute == previous):
            order = "strictly increasing" if strict else "ordered"
            raise ValueError(f"{path} must be {order} and fit within the focus block.")
        previous = minute


def validate_time_blocking(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} compares two reply policies using one fixture.")
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    minutes = require_integer(fixture.get("minutes"), f"{path}.fixture.minutes", 1)
    require_integer(fixture.get("replyMinutes"), f"{path}.fixture.replyMinutes", 1)
    validate_times(fixture.get("arrivals"), f"{path}.fixture.arrivals", minutes)
    schedules = fixture.get("schedules")
    if not isinstance(schedules, list) or not schedules:
        raise ValueError(f"{path}.fixture.schedules must list reply schedules.")
    schedule_ids = set()
    for index, entry in enumerate(schedules):
        schedule_path = f"{path}.fixture.schedules[{index}]"
        schedule = require_object(entry, schedule_path)
        schedule_id = schedule.get("id")
        require_text(schedule_id, f"{schedule_path}.id")
        if schedule_id in schedule_ids:
            raise ValueError(f"{schedule_path}.id is a duplicate schedule ID.")
        schedule_ids.add(schedule_id)
        require_text(schedule.get("label"), f"{schedule_path}.label")
        validate_times(schedule.get("starts"), f"{schedule_path}.starts", minutes - 1, strict=True)

    controls = require_object(case.get("controls"), f"{path}.controls")
    preset = require_object(case.get("preset"), f"{path}.preset")
    validate_integer_control(controls, preset, "resumptionMinutes", path, 0)
    schedule_id = preset.get("scheduleId")
    require_text(schedule_id, f"{path}.preset.scheduleId")
    if schedule_id not in schedule_ids:
        raise ValueError(f"{path}.preset.scheduleId must name an existing reply schedule.")


def validate_rework_observations(observations, path):
    if not isinstance(observations, list) or not observations:
        raise ValueError(f"{path} must list daily rework observations.")
    for index, entry in enumerate(observations):
        observation_path = f"{path}[{index}]"
        observation = require_object(entry, observation_path)
        reviewed = require_integer(observation.get("reviewed"), f"{observation_path}.reviewed", 1)
        reworked = require_integer(observation.get("reworked"), f"{observation_path}.reworked", 0)
        if reworked > reviewed:
            raise ValueError(f"{observation_path}.reworked cannot exceed reviewed.")
    return len(observations)


def validate_pdsa_run_chart(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} needs the shared baseline inside its run-chart fixture.")
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    validate_rework_observations(fixture.get("baseline"), f"{path}.fixture.baseline")
    require_integer(fixture.get("shiftLength"), f"{path}.fixture.shiftLength", 2)
    scenarios = fixture.get("scenarios")
    if not isinstance(scenarios, list) or len(scenarios) < 2:
        raise ValueError(f"{path}.fixture.scenarios must list at least two patterns.")
    scenario_ids = set()
    follow_up_lengths = set()
    for index, entry in enumerate(scenarios):
        scenario_path = f"{path}.fixture.scenarios[{index}]"
        scenario = require_object(entry, scenario_path)
        scenario_id = scenario.get("id")
        require_text(scenario_id, f"{scenario_path}.id")
        if scenario_id in scenario_ids or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", scenario_id):
            raise ValueError(f"{scenario_path}.id is invalid or duplicated.")
        scenario_ids.add(scenario_id)
        require_text(scenario.get("label"), f"{scenario_path}.label")
        follow_up_lengths.add(validate_rework_observations(
            scenario.get("observations"), f"{scenario_path}.observations"
        ))
    if len(follow_up_lengths) != 1:
        raise ValueError(f"{path}.fixture.scenarios must use the same follow-up length.")

    controls = require_object(case.get("controls"), f"{path}.controls")
    preset = require_object(case.get("preset"), f"{path}.preset")
    maximum = validate_integer_control(controls, preset, "followUpDays", path, 1)
    if maximum > min(follow_up_lengths):
        raise ValueError(f"{path}.controls.followUpDays.max exceeds the follow-up period.")


def validate_state_capacity(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} compares two work plans in one block.")
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    work = require_integer(fixture.get("workMinutes"), f"{path}.fixture.workMinutes", 1)
    full = require_integer(fixture.get("fullMinutes"), f"{path}.fixture.fullMinutes", 2)
    brief = require_integer(fixture.get("briefMinutes"), f"{path}.fixture.briefMinutes", 1)
    require_integer(fixture.get("routineMinutes"), f"{path}.fixture.routineMinutes", 0)
    if not brief < full <= work:
        raise ValueError(f"{path}.fixture must fit the shorter summary and full brief inside the work block.")

    controls = require_object(case.get("controls"), f"{path}.controls")
    preset = require_object(case.get("preset"), f"{path}.preset")
    high = validate_integer_control(controls, preset, "focusMinutes", path, 0)
    control = controls["focusMinutes"]
    step = require_integer(control.get("step"), f"{path}.controls.focusMinutes.step", 1)
    low = control["min"]
    if high > work:
        raise ValueError(f"{path}.controls.focusMinutes.max exceeds the work block.")
    if (high - low) % step or (preset["focusMinutes"] - low) % step:
        raise ValueError(f"{path}.controls.focusMinutes requires the range and preset to align with step.")


def validate_authority_routing(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} routes decisions using a single fixture.")
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    for field in ("driver", "escalation", "informed"):
        require_text(fixture.get(field), f"{path}.fixture.{field}")
    decisions = fixture.get("decisionTypes")
    if not isinstance(decisions, list) or not decisions:
        raise ValueError(f"{path}.fixture.decisionTypes must list decision types.")
    decision_ids = set()
    for index, entry in enumerate(decisions):
        decision_path = f"{path}.fixture.decisionTypes[{index}]"
        decision = require_object(entry, decision_path)
        decision_id = decision.get("id")
        require_text(decision_id, f"{decision_path}.id")
        if decision_id in decision_ids or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", decision_id):
            raise ValueError(f"{decision_path}.id is invalid or duplicated.")
        decision_ids.add(decision_id)
        require_text(decision.get("label"), f"{decision_path}.label")
        for field in ("approver", "backup"):
            if field not in decision:
                raise ValueError(f"{decision_path}.{field} must be named or explicitly null.")
            if decision[field] is not None:
                require_text(decision[field], f"{decision_path}.{field}")
        backup = decision["backup"]
        if backup is not None and decision["approver"] in (None, backup):
            raise ValueError(f"{decision_path}.backup requires a distinct named approver.")

    controls = require_object(case.get("controls"), f"{path}.controls")
    preset = require_object(case.get("preset"), f"{path}.preset")
    for field in ("decisionType", "approverAvailable"):
        control = require_object(controls.get(field), f"{path}.controls.{field}")
        require_text(control.get("label"), f"{path}.controls.{field}.label")
    selection = preset.get("decisionType")
    require_text(selection, f"{path}.preset.decisionType")
    if selection not in decision_ids:
        raise ValueError(f"{path}.preset.decisionType must name a listed decision type.")
    if type(preset.get("approverAvailable")) is not bool:
        raise ValueError(f"{path}.preset.approverAvailable must be a boolean.")


def validate_value_stream(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} compares current and proposed waits in one fixture.")
    fixture = require_object(case.get("fixture"), f"{path}.fixture")
    stages = fixture.get("stages")
    if not isinstance(stages, list) or len(stages) < 2:
        raise ValueError(f"{path}.fixture.stages must list at least two stages.")
    by_id = {}
    for index, entry in enumerate(stages):
        stage_path = f"{path}.fixture.stages[{index}]"
        stage = require_object(entry, stage_path)
        stage_id = stage.get("id")
        require_text(stage_id, f"{stage_path}.id")
        if stage_id in by_id or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", stage_id):
            raise ValueError(f"{stage_path}.id is invalid or duplicated.")
        by_id[stage_id] = stage
        require_text(stage.get("label"), f"{stage_path}.label")
        if "waitLabel" in stage:
            require_text(stage["waitLabel"], f"{stage_path}.waitLabel")
        for field in ("touchMinutes", "currentWaitMinutes", "proposedWaitMinutes"):
            require_integer(stage.get(field), f"{stage_path}.{field}", 0)

    adjustable = fixture.get("adjustableStage")
    require_text(adjustable, f"{path}.fixture.adjustableStage")
    if adjustable not in by_id:
        raise ValueError(f"{path}.fixture.adjustableStage must name a value stream stage.")
    controls = require_object(case.get("controls"), f"{path}.controls")
    preset = require_object(case.get("preset"), f"{path}.preset")
    maximum = validate_integer_control(controls, preset, "waitMinutes", path, 0)
    control = controls["waitMinutes"]
    low = control["min"]
    step = require_integer(control.get("step"), f"{path}.controls.waitMinutes.step", 1)
    if (maximum - low) % step or (preset["waitMinutes"] - low) % step:
        raise ValueError(f"{path}.controls.waitMinutes requires the range and preset to align with step.")
    if preset["waitMinutes"] != by_id[adjustable]["proposedWaitMinutes"]:
        raise ValueError(f"{path}.preset.waitMinutes must match the proposed wait for its stage.")
    touch = sum(stage["touchMinutes"] for stage in stages)
    current = touch + sum(stage["currentWaitMinutes"] for stage in stages)
    proposed_max = touch + maximum + sum(
        stage["proposedWaitMinutes"] for stage in stages if stage["id"] != adjustable
    )
    require_integer(max(current, proposed_max), f"{path}.fixture maximum lead minutes", 1)


def validate_case_ratio(value, path, count_field):
    pair = require_object(value, path)
    total = require_integer(pair.get("total"), f"{path}.total", 1)
    count = require_integer(pair.get(count_field), f"{path}.{count_field}", 0)
    if count > total:
        raise ValueError(f"{path}.{count_field} cannot exceed total.")
    return count, total


def decision_fixture(case, path):
    if "board" in case or "baseline" in case:
        raise ValueError(f"{path} needs one exercise fixture without a board or separate baseline.")
    return require_object(case.get("fixture"), f"{path}.fixture")


def validate_cynefin_ooda(case, path):
    fixture = decision_fixture(case, path)
    total = require_integer(fixture.get("conversationsPerInvitation"), f"{path}.fixture.conversationsPerInvitation", 1)
    watch = require_integer(fixture.get("watchRequests"), f"{path}.fixture.watchRequests", 0)
    question = require_integer(fixture.get("questionRequests"), f"{path}.fixture.questionRequests", 0)
    confusion = require_integer(fixture.get("questionDropOffQuestions"), f"{path}.fixture.questionDropOffQuestions", 0)
    if max(watch, question) > total or confusion > question:
        raise ValueError(f"{path}.fixture probe counts must fit their denominators.")


def validate_exercise_options(entries, path, minimum, text_fields):
    if not isinstance(entries, list) or len(entries) < minimum:
        raise ValueError(f"{path} must contain at least {minimum} options.")
    ids = set()
    for index, entry in enumerate(entries):
        entry_path = f"{path}[{index}]"
        entry = require_object(entry, entry_path)
        option_id = entry.get("id")
        require_text(option_id, f"{entry_path}.id")
        if option_id in ids or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", option_id):
            raise ValueError(f"{entry_path}.id is invalid or duplicated.")
        ids.add(option_id)
        for field in text_fields:
            require_text(entry.get(field), f"{entry_path}.{field}")
    return ids


def validate_eisenhower_smart(case, path):
    fixture = decision_fixture(case, path)
    capacity = require_integer(fixture.get("capacityMinutes"), f"{path}.fixture.capacityMinutes", 1)
    tasks = fixture.get("tasks")
    validate_exercise_options(tasks, f"{path}.fixture.tasks", 4, ("label", "context", "reason"))
    do_minutes = 0
    for index, task in enumerate(tasks):
        task_path = f"{path}.fixture.tasks[{index}]"
        minutes = require_integer(task.get("todayMinutes"), f"{task_path}.todayMinutes", 1)
        if task.get("expected") not in ("do", "schedule", "delegate", "drop"):
            raise ValueError(f"{task_path}.expected must name a priority bucket.")
        if task["expected"] == "do":
            do_minutes += minutes
    if do_minutes > capacity:
        raise ValueError(f"{path}.fixture case plan exceeds today’s capacity.")
    require_integer(sum(task["todayMinutes"] for task in tasks), f"{path}.fixture total task minutes", 1)
    goal_ids = validate_exercise_options(fixture.get("goals"), f"{path}.fixture.goals", 2, ("label", "reason"))
    expected = fixture.get("expectedGoal")
    require_text(expected, f"{path}.fixture.expectedGoal")
    if expected not in goal_ids:
        raise ValueError(f"{path}.fixture.expectedGoal must name a listed goal.")
    for observation in ("baseline", "trial"):
        validate_case_ratio(fixture.get(observation), f"{path}.fixture.{observation}", "completed")


def validate_form_comparison(visual, path):
    require_text(visual.get("scenario"), f"{path}.scenario")
    fields = visual.get("fields")
    if not isinstance(fields, list) or len(fields) < 2:
        raise ValueError(f"{path}.fields must describe at least two form fields.")
    for index, field in enumerate(fields):
        field_path = f"{path}.fields[{index}]"
        field = require_object(field, field_path)
        for key in ("label", "example", "guidance"):
            require_text(field.get(key), f"{field_path}.{key}")
    for stage in ("before", "after"):
        validate_case_ratio(visual.get("scores"), f"{path}.scores", stage)


def validate_intake_breakdown(visual, path):
    routes = visual.get("routes")
    if not isinstance(routes, list) or len(routes) != 2:
        raise ValueError(f"{path}.routes must describe two intake routes.")
    totals = []
    for index, route in enumerate(routes):
        route_path = f"{path}.routes[{index}]"
        _, total = validate_case_ratio(route, route_path, "returns")
        require_text(route.get("label"), f"{route_path}.label")
        totals.append(total)
    require_integer(sum(totals), f"{path}.total baseline listings", 1)
    stale = require_integer(visual.get("staleReturns"), f"{path}.staleReturns", 0)
    if stale > routes[0]["returns"]:
        raise ValueError(f"{path}.staleReturns cannot exceed first-route returns.")
    pilot = visual.get("pilot")
    validate_case_ratio(pilot, f"{path}.pilot", "returns")
    require_text(pilot.get("label"), f"{path}.pilot.label")
    threshold, batch_size = validate_case_ratio(visual.get("threshold"), f"{path}.threshold", "returns")
    if threshold == batch_size:
        raise ValueError(f"{path}.threshold must allow the control rule to trigger.")


def validate_evidence_map(visual, path):
    notes = visual.get("notes")
    if not isinstance(notes, list) or len(notes) != 3:
        raise ValueError(f"{path}.notes must describe three contributions to the decision.")
    ids = []
    for index, note in enumerate(notes):
        note_path = f"{path}.notes[{index}]"
        note = require_object(note, note_path)
        for field in ("id", "label", "role", "text"):
            require_text(note.get(field), f"{note_path}.{field}")
        ids.append(note["id"])
    if len(ids) != len(set(ids)):
        raise ValueError(f"{path}.notes must have distinct IDs.")
    for field in ("recommendation", "check"):
        require_text(visual.get(field), f"{path}.{field}")


VISUAL_VALIDATORS = {
    "form-comparison": validate_form_comparison,
    "intake-breakdown": validate_intake_breakdown,
    "evidence-map": validate_evidence_map,
}


MODEL_VALIDATORS = {
    "kanban-flow": validate_flow,
    "time-blocking": validate_time_blocking,
    "pdsa-run-chart": validate_pdsa_run_chart,
    "state-capacity": validate_state_capacity,
    "authority-routing": validate_authority_routing,
    "value-stream": validate_value_stream,
    "cynefin-ooda": validate_cynefin_ooda,
    "eisenhower-smart": validate_eisenhower_smart,
}


def validate_cases(cases, rules, method_anchors):
    if not isinstance(cases, list):
        raise ValueError("cases must be a list.")

    case_ids = set()
    method_ids = set(method_anchors.values())
    for index, entry in enumerate(cases):
        path = f"cases[{index}]"
        case = require_object(entry, path)
        case_id = case.get("id")
        require_text(case_id, f"{path}.id")
        if case_id in case_ids or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", case_id):
            raise ValueError(f"{path}.id is invalid or duplicated: {case_id}")
        case_ids.add(case_id)
        for field in ("title", "summary"):
            require_text(case.get(field), f"{path}.{field}")
        related = case.get("methodIds")
        if not isinstance(related, list) or not related:
            raise ValueError(f"{path}.methodIds must list related method IDs.")
        if any(not isinstance(anchor, str) or anchor not in method_ids for anchor in related):
            raise ValueError(f"{path}.methodIds has an unknown method anchor.")
        if len(related) != len(set(related)):
            raise ValueError(f"{path}.methodIds lists a method twice.")
        search_terms = case.get("searchTerms", [])
        if not isinstance(search_terms, list):
            raise ValueError(f"{path}.searchTerms must be a list of phrases.")
        for phrase in search_terms:
            require_text(phrase, f"{path}.searchTerms")

        example = require_object(case.get("example"), f"{path}.example")
        for field in ("setting", "decision", "result", "limits"):
            require_text(example.get(field), f"{path}.example.{field}")
        steps = example.get("steps")
        if not isinstance(steps, list) or not steps:
            raise ValueError(f"{path}.example.steps must list at least one step.")
        for step in steps:
            require_text(step, f"{path}.example.steps")

        if "artifact" in case:
            artifact = require_object(case["artifact"], f"{path}.artifact")
            require_text(artifact.get("title"), f"{path}.artifact.title")
            fields = artifact.get("fields")
            if not isinstance(fields, list) or not fields:
                raise ValueError(f"{path}.artifact.fields must list at least one field.")
            for field_index, entry in enumerate(fields):
                field_path = f"{path}.artifact.fields[{field_index}]"
                field = require_object(entry, field_path)
                require_text(field.get("label"), f"{field_path}.label")
                require_text(field.get("value"), f"{field_path}.value")

        if "visual" in case:
            visual_path = f"{path}.visual"
            visual = require_object(case["visual"], visual_path)
            for field in ("type", "title", "caption"):
                require_text(visual.get(field), f"{visual_path}.{field}")
            validate_visual = VISUAL_VALIDATORS.get(visual["type"])
            if not validate_visual:
                raise ValueError(f"{visual_path}.type must name a supported annotated visual.")
            validate_visual(visual, visual_path)

        sources = case.get("sources")
        if not isinstance(sources, list) or not sources:
            raise ValueError(f"{path}.sources must list at least one reference.")
        for source in sources:
            source = require_object(source, f"{path}.sources")
            for field in ("label", "note", "url"):
                require_text(source.get(field), f"{path}.sources.{field}")
            url = urlsplit(source["url"])
            if url.scheme not in ("http", "https") or not url.hostname:
                raise ValueError(f"{path}.sources must use web URLs.")

        model = case.get("model")
        validate_model = MODEL_VALIDATORS.get(model) if isinstance(model, str) else None
        if validate_model:
            validate_model(case, path)
        elif model is not None or "board" in case:
            raise ValueError(f"{path} needs a supported model for its board or playground.")

    for index, rule in enumerate(rules):
        if "caseId" in rule:
            case_id = rule["caseId"]
            if not isinstance(case_id, str) or case_id not in case_ids:
                raise ValueError(f"selection_rules[{index}].caseId must name an existing case.")
