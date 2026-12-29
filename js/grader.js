(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Utils = SGCC.Utils;

  function roundScore(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function grade(paper, state, reason) {
    var questions = paper.allQuestions || [];
    var totalCount = questions.length;
    var earnedScore = 0;
    var correctCount = 0;
    var wrongCount = 0;
    var unansweredCount = 0;
    var items = [];

    questions.forEach(function (question) {
      // 先规范化：多选题会先排序并去重，再进行比较，避免选项点击顺序影响判分。
      var userAnswer = Utils.normalizeAnswer(question, state.answers[question.id]);
      var correctAnswer = Utils.normalizeAnswer(question, question.answer);
      var blank = Utils.isBlankAnswer(userAnswer);
      var isCorrect = false;

      if (!blank) {
        isCorrect = Utils.answersMatch(question, userAnswer, correctAnswer);
      }

      var status = blank ? "unanswered" : (isCorrect ? "correct" : "wrong");
      var awarded = isCorrect ? Number(question.score) || 0 : 0;

      if (status === "correct") {
        correctCount += 1;
      } else if (status === "wrong") {
        wrongCount += 1;
      } else {
        unansweredCount += 1;
      }

      earnedScore += awarded;
      items.push({
        id: question.id,
        question: question,
        userAnswer: userAnswer,
        correctAnswer: correctAnswer,
        isCorrect: isCorrect,
        status: status,
        awarded: roundScore(awarded),
        score: Number(question.score) || 0
      });
    });

    var finishedAt = Number(state.finishedAt) || Date.now();
    var deadlineAt = Number(state.deadlineAt) || finishedAt;
    var startedAt = Number(state.startedAt) || finishedAt;
    var effectiveEnd = Math.min(finishedAt, deadlineAt);
    var timeUsedSeconds = Math.max(0, Math.floor((effectiveEnd - startedAt) / 1000));

    return {
      paperId: paper.id,
      reason: reason || state.reason || "manual",
      totalCount: totalCount,
      totalScore: roundScore(paper.fullScore),
      earnedScore: roundScore(earnedScore),
      scoreRate: paper.fullScore > 0 ? (earnedScore / paper.fullScore) * 100 : 0,
      accuracy: totalCount > 0 ? (correctCount / totalCount) * 100 : 0,
      correctCount: correctCount,
      wrongCount: wrongCount,
      unansweredCount: unansweredCount,
      timeUsedSeconds: timeUsedSeconds,
      durationSeconds: (Number(paper.durationMinutes) || 0) * 60,
      items: items
    };
  }

  SGCC.Grader = {
    grade: grade
  };
})(window);
