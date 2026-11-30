(() => {
  const OPERATOR_SYMBOLS = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  const MAX_INPUT_LENGTH = 16;

  const state = {
    currentValue: "0",
    previousValue: null,
    operator: null,
    lastOperand: null,
    lastOperator: null,
    shouldResetInput: false,
    errorMessage: null,
    expressionText: "",
  };

  const displayContainer = document.getElementById("display-container");
  const expressionEl = document.getElementById("expression");
  const resultEl = document.getElementById("result");
  const keypadEl = document.querySelector(".keypad");
  const themeToggleEl = document.getElementById("theme-toggle");
  const themeLabelEl = themeToggleEl.querySelector(".theme-label");

  function initTheme() {
    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem("calc-theme");
    } catch {
      savedTheme = null;
    }

    const prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    const initialTheme = savedTheme || (prefersDark ? "dark" : "light");
    applyTheme(initialTheme, false);
  }

  function applyTheme(theme, persist = true) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", theme);
    themeToggleEl.setAttribute("aria-pressed", String(isDark));
    themeLabelEl.textContent = isDark ? "Light" : "Dark";

    if (persist) {
      try {
        localStorage.setItem("calc-theme", theme);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
  }

  function toggleTheme() {
    const current =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    applyTheme(current === "dark" ? "light" : "dark");
  }

  function formatNumber(num) {
    if (!Number.isFinite(num)) {
      return null;
    }

    // Eliminate binary floating-point rounding artifacts (e.g. 0.1 + 0.2)
    const rounded = Number(num.toPrecision(12));
    if (Object.is(rounded, -0)) {
      return "0";
    }

    const abs = Math.abs(rounded);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
      return rounded.toExponential(6).replace(/\.?0+e/, "e");
    }

    return String(rounded);
  }

  function compute(a, operator, b) {
    switch (operator) {
      case "+":
        return { value: a + b };
      case "-":
        return { value: a - b };
      case "*":
        return { value: a * b };
      case "/":
        if (b === 0) {
          return { error: "Cannot divide by 0" };
        }
        return { value: a / b };
      default:
        return { error: "Invalid operation" };
    }
  }

  function setError(message) {
    state.errorMessage = message;
    state.previousValue = null;
    state.operator = null;
    state.lastOperand = null;
    state.lastOperator = null;
    state.shouldResetInput = true;
  }

  function clearAll() {
    state.currentValue = "0";
    state.previousValue = null;
    state.operator = null;
    state.lastOperand = null;
    state.lastOperator = null;
    state.shouldResetInput = false;
    state.errorMessage = null;
    state.expressionText = "";
  }

  function inputDigit(digit) {
    if (state.errorMessage) {
      clearAll();
    }

    if (state.shouldResetInput) {
      state.currentValue = digit;
      state.shouldResetInput = false;
      if (!state.operator) {
        state.expressionText = "";
      }
      return;
    }

    if (state.currentValue === "0") {
      state.currentValue = digit;
      return;
    }

    if (state.currentValue === "-0") {
      state.currentValue = `-${digit}`;
      return;
    }

    const digitCount = state.currentValue.replace(/[^0-9]/g, "").length;
    if (digitCount >= MAX_INPUT_LENGTH) {
      return;
    }

    state.currentValue += digit;
  }

  function inputDecimal() {
    if (state.errorMessage) {
      clearAll();
    }

    if (state.shouldResetInput) {
      state.currentValue = "0.";
      state.shouldResetInput = false;
      if (!state.operator) {
        state.expressionText = "";
      }
      return;
    }

    if (!state.currentValue.includes(".")) {
      state.currentValue += ".";
    }
  }

  function backspace() {
    if (state.errorMessage) {
      clearAll();
      return;
    }

    if (state.shouldResetInput) {
      return;
    }

    if (
      state.currentValue.length <= 1 ||
      (state.currentValue.length === 2 && state.currentValue.startsWith("-"))
    ) {
      state.currentValue = "0";
      return;
    }

    state.currentValue = state.currentValue.slice(0, -1);
  }

  function negate() {
    if (state.errorMessage) {
      return;
    }

    if (state.currentValue === "0" || state.currentValue === "0.") {
      return;
    }

    if (state.currentValue.startsWith("-")) {
      state.currentValue = state.currentValue.slice(1);
    } else {
      state.currentValue = `-${state.currentValue}`;
    }
  }

  function applyPercent() {
    if (state.errorMessage) {
      return;
    }

    const current = Number(state.currentValue);
    if (!Number.isFinite(current)) {
      setError("Invalid input");
      return;
    }

    let percentValue;
    if (state.previousValue !== null && (state.operator === "+" || state.operator === "-")) {
      percentValue = (state.previousValue * current) / 100;
    } else {
      percentValue = current / 100;
    }

    const formatted = formatNumber(percentValue);
    if (formatted === null) {
      setError("Overflow");
      return;
    }

    state.currentValue = formatted;
    state.shouldResetInput = false;
  }

  function selectOperator(nextOperator) {
    if (state.errorMessage) {
      return;
    }

    const current = Number(state.currentValue);
    if (!Number.isFinite(current)) {
      setError("Invalid input");
      return;
    }

    // Replace pending operator without evaluating if user changes mind
    if (state.operator && state.shouldResetInput) {
      state.operator = nextOperator;
      state.expressionText = `${formatNumber(state.previousValue)} ${OPERATOR_SYMBOLS[nextOperator]}`;
      return;
    }

    if (state.previousValue !== null && state.operator) {
      const outcome = compute(state.previousValue, state.operator, current);
      if (outcome.error) {
        state.expressionText = `${formatNumber(state.previousValue)} ${OPERATOR_SYMBOLS[state.operator]} ${formatNumber(current)} =`;
        setError(outcome.error);
        return;
      }

      const formatted = formatNumber(outcome.value);
      if (formatted === null) {
        setError("Overflow");
        return;
      }

      state.previousValue = Number(formatted);
      state.currentValue = formatted;
    } else {
      state.previousValue = current;
    }

    state.operator = nextOperator;
    state.shouldResetInput = true;
    state.lastOperand = null;
    state.lastOperator = null;
    state.expressionText = `${formatNumber(state.previousValue)} ${OPERATOR_SYMBOLS[nextOperator]}`;
  }

  function evaluate() {
    if (state.errorMessage) {
      return;
    }

    const current = Number(state.currentValue);
    if (!Number.isFinite(current)) {
      setError("Invalid input");
      return;
    }

    if (state.operator && state.previousValue !== null) {
      const operandA = state.previousValue;
      const operandB = current;
      const op = state.operator;

      const outcome = compute(operandA, op, operandB);
      state.expressionText = `${formatNumber(operandA)} ${OPERATOR_SYMBOLS[op]} ${formatNumber(operandB)} =`;

      if (outcome.error) {
        setError(outcome.error);
        return;
      }

      const formatted = formatNumber(outcome.value);
      if (formatted === null) {
        setError("Overflow");
        return;
      }

      state.currentValue = formatted;
      state.previousValue = null;
      state.operator = null;
      state.lastOperand = operandB;
      state.lastOperator = op;
      state.shouldResetInput = true;
      return;
    }

    // Repeated equals repeats the last binary operation
    if (state.lastOperator && state.lastOperand !== null) {
      const outcome = compute(current, state.lastOperator, state.lastOperand);
      state.expressionText = `${formatNumber(current)} ${OPERATOR_SYMBOLS[state.lastOperator]} ${formatNumber(state.lastOperand)} =`;

      if (outcome.error) {
        setError(outcome.error);
        return;
      }

      const formatted = formatNumber(outcome.value);
      if (formatted === null) {
        setError("Overflow");
        return;
      }

      state.currentValue = formatted;
      state.shouldResetInput = true;
    }
  }

  function render() {
    const isError = Boolean(state.errorMessage);
    displayContainer.classList.toggle("is-error", isError);

    expressionEl.textContent = state.expressionText;
    const displayText = isError ? state.errorMessage : state.currentValue;
    resultEl.textContent = displayText;
    resultEl.classList.toggle("compact", !isError && displayText.length > 10);

    document.querySelectorAll(".btn-operator").forEach((btn) => {
      const isActive =
        !isError &&
        state.shouldResetInput &&
        state.operator === btn.dataset.operator;
      btn.classList.toggle("is-active", isActive);
    });
  }

  function handleAction(button) {
    const { digit, operator, action } = button.dataset;

    if (digit !== undefined) {
      inputDigit(digit);
    } else if (operator !== undefined) {
      selectOperator(operator);
    } else if (action === "decimal") {
      inputDecimal();
    } else if (action === "clear") {
      clearAll();
    } else if (action === "backspace") {
      backspace();
    } else if (action === "negate") {
      negate();
    } else if (action === "percent") {
      applyPercent();
    } else if (action === "equals") {
      evaluate();
    }

    render();
  }

  function flashButton(selector) {
    const btn = keypadEl.querySelector(selector);
    if (!btn) return;
    btn.classList.add("is-pressed");
    setTimeout(() => btn.classList.remove("is-pressed"), 120);
  }

  keypadEl.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    handleAction(button);
  });

  themeToggleEl.addEventListener("click", toggleTheme);

  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const { key } = event;

    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      inputDigit(key);
      flashButton(`[data-digit="${key}"]`);
      render();
      return;
    }

    if (key === "." || key === ",") {
      event.preventDefault();
      inputDecimal();
      flashButton('[data-action="decimal"]');
      render();
      return;
    }

    if (key === "+" || key === "-" || key === "*" || key === "/") {
      event.preventDefault();
      selectOperator(key);
      flashButton(`[data-operator="${key}"]`);
      render();
      return;
    }

    if (key === "Enter" || key === "=") {
      event.preventDefault();
      evaluate();
      flashButton('[data-action="equals"]');
      render();
      return;
    }

    if (key === "Backspace") {
      event.preventDefault();
      backspace();
      flashButton('[data-action="backspace"]');
      render();
      return;
    }

    if (key === "Escape" || key === "Delete") {
      event.preventDefault();
      clearAll();
      flashButton('[data-action="clear"]');
      render();
      return;
    }

    if (key === "%") {
      event.preventDefault();
      applyPercent();
      flashButton('[data-action="percent"]');
      render();
    }
  });

  initTheme();
  render();
})();
