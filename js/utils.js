(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function formatNumber(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) {
      return "0";
    }
    return number.toLocaleString("zh-CN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
  }

  function formatPercent(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) {
      return "0%";
    }
    var text = number.toFixed(1);
    if (text.endsWith(".0")) {
      text = text.slice(0, -2);
    }
    return text + "%";
  }

  function formatDuration(totalSeconds) {
    var seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    var remaining = seconds % 60;
    return pad2(hours) + ":" + pad2(minutes) + ":" + pad2(remaining);
  }

  function formatCountdown(totalSeconds) {
    var seconds = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    return formatDuration(seconds);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isMultiple(question) {
    return question.type === "multiple" ||
      (question.type === "material" && question.answerMode === "multiple");
  }

  function isJudgment(question) {
    return question.type === "judgment";
  }

  function isMaterial(question) {
    return question.type === "material";
  }

  function isBlankAnswer(answer) {
    if (Array.isArray(answer)) {
      return answer.length === 0;
    }
    return answer == null || String(answer).trim() === "";
  }

  function optionOrder(question) {
    if (Array.isArray(question.options) && question.options.length) {
      return question.options.map(function (option) {
        return option.key;
      });
    }
    return ["A", "B", "C", "D"];
  }

  function sortAnswer(question, answer) {
    var order = optionOrder(question);
    return answer.slice().sort(function (left, right) {
      var leftIndex = order.indexOf(left);
      var rightIndex = order.indexOf(right);
      if (leftIndex === -1) leftIndex = 999;
      if (rightIndex === -1) rightIndex = 999;
      if (leftIndex !== rightIndex) {
        return leftIndex - rightIndex;
      }
      return left.localeCompare(right);
    });
  }

  function normalizeAnswer(question, answer) {
    if (isMultiple(question)) {
      if (!Array.isArray(answer)) {
        return [];
      }
      var unique = [];
      answer.forEach(function (item) {
        var normalized = String(item == null ? "" : item).trim().toUpperCase();
        if (normalized && unique.indexOf(normalized) === -1) {
          unique.push(normalized);
        }
      });
      return sortAnswer(question, unique);
    }

    if (Array.isArray(answer)) {
      answer = answer.length ? answer[0] : "";
    }
    return String(answer == null ? "" : answer).trim().toUpperCase();
  }

  function answersMatch(question, userAnswer, correctAnswer) {
    var user = normalizeAnswer(question, userAnswer);
    var correct = normalizeAnswer(question, correctAnswer);

    if (isBlankAnswer(user) || isBlankAnswer(correct)) {
      return false;
    }

    if (isMultiple(question)) {
      if (user.length !== correct.length) {
        return false;
      }
      return user.every(function (item, index) {
        return item === correct[index];
      });
    }

    return user === correct;
  }

  function formatAnswer(question, answer) {
    var normalized = normalizeAnswer(question, answer);
    if (isBlankAnswer(normalized)) {
      return "未作答";
    }
    if (isJudgment(question)) {
      return normalized === "A" ? "A（正确）" : normalized === "B" ? "B（错误）" : normalized;
    }
    if (Array.isArray(normalized)) {
      return normalized.join("、");
    }
    return normalized;
  }

  function questionTypeLabel(question) {
    if (question.type === "material") {
      return question.answerMode === "multiple" ? "材料题 · 多选" : "材料题 · 单选";
    }
    if (question.type === "single") return "单选题";
    if (question.type === "multiple") return "多选题";
    if (question.type === "judgment") return "判断题";
    return "题目";
  }

  function answerHint(question) {
    if (question.type === "multiple" ||
      (question.type === "material" && question.answerMode === "multiple")) {
      return "多选题：少选、多选、错选、未选均不得分。";
    }
    if (question.type === "judgment") {
      return "判断题：A 表示正确，B 表示错误。";
    }
    return "单选题：请选择一个最符合题意的选项。";
  }

  function sumScores(questions) {
    return questions.reduce(function (total, question) {
      return total + (Number(question.score) || 0);
    }, 0);
  }

  SGCC.Utils = {
    pad2: pad2,
    formatNumber: formatNumber,
    formatPercent: formatPercent,
    formatDuration: formatDuration,
    formatCountdown: formatCountdown,
    escapeHtml: escapeHtml,
    isMultiple: isMultiple,
    isJudgment: isJudgment,
    isMaterial: isMaterial,
    isBlankAnswer: isBlankAnswer,
    normalizeAnswer: normalizeAnswer,
    answersMatch: answersMatch,
    formatAnswer: formatAnswer,
    questionTypeLabel: questionTypeLabel,
    answerHint: answerHint,
    sumScores: sumScores
  };
})(window);
