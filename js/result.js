(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Utils = SGCC.Utils;
  var Content = SGCC.Content;

  var Result = {
    onHome: null,
    elements: null,

    init: function (options) {
      this.onHome = options.onHome;
      this.elements = {
        title: document.getElementById("result-paper-title"),
        banner: document.getElementById("result-banner"),
        summary: document.getElementById("result-summary"),
        content: document.getElementById("result-content"),
        home: document.getElementById("result-home")
      };
      this.elements.home.addEventListener("click", function () {
        if (this.onHome) {
          this.onHome();
        }
      }.bind(this));
    },

    show: function (paper, result) {
      this.elements.title.textContent = paper.title;
      this.renderBanner(result);
      this.renderSummary(paper, result);
      this.renderDetails(paper, result);
      global.scrollTo(0, 0);
    },

    renderBanner: function (result) {
      if (result.reason === "timeout") {
        this.elements.banner.textContent = "考试时间到，系统已自动交卷。";
        this.elements.banner.hidden = false;
      } else {
        this.elements.banner.textContent = "";
        this.elements.banner.hidden = true;
      }
    },

    renderSummary: function (paper, result) {
      var summary = this.elements.summary;
      var metrics = [
        {
          label: "正确率",
          value: Utils.formatPercent(result.accuracy),
          caption: "答对题数 ÷ 总题数",
          className: ""
        },
        {
          label: "答对题数",
          value: String(result.correctCount),
          caption: "全部选对的多选题计 1 题",
          className: "is-correct"
        },
        {
          label: "答错题数",
          value: String(result.wrongCount),
          caption: "已作答但未得满分",
          className: "is-wrong"
        },
        {
          label: "未答题数",
          value: String(result.unansweredCount),
          caption: "没有选择答案",
          className: "is-unanswered"
        },
        {
          label: "用时",
          value: Utils.formatDuration(result.timeUsedSeconds),
          caption: "限时 " + paper.durationMinutes + " 分钟",
          className: ""
        }
      ];

      summary.innerHTML =
        '<div class="score-panel">' +
          '<p class="eyebrow">TOTAL SCORE</p>' +
          '<div class="score-number"><strong>' + Utils.escapeHtml(Utils.formatNumber(result.earnedScore)) +
            '</strong><span>/ ' + Utils.escapeHtml(Utils.formatNumber(result.totalScore)) + '</span></div>' +
          '<p class="score-caption">总分 / 满分</p>' +
          '<div class="score-rate"><span>得分率</span><strong>' +
            Utils.escapeHtml(Utils.formatPercent(result.scoreRate)) + '</strong></div>' +
        '</div>' +
        '<div class="result-metrics">' +
          metrics.map(function (metric) {
            return (
              '<div class="metric-card ' + metric.className + '">' +
                '<span>' + Utils.escapeHtml(metric.label) + '</span>' +
                '<strong>' + Utils.escapeHtml(metric.value) + '</strong>' +
                '<small>' + Utils.escapeHtml(metric.caption) + '</small>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    },

    renderDetails: function (paper, result) {
      var content = this.elements.content;
      content.innerHTML = "";

      var itemMap = {};
      result.items.forEach(function (item) {
        itemMap[item.id] = item;
      });

      paper.sections.forEach(function (section) {
        var sectionElement = document.createElement("section");
        sectionElement.className = "review-section";

        var sectionHead = document.createElement("div");
        sectionHead.className = "review-section-head";
        var count = section.type === "material"
          ? section.materials.reduce(function (total, material) {
            return total + material.questions.length;
          }, 0)
          : section.questions.length;
        sectionHead.innerHTML =
          "<h2>" + Utils.escapeHtml(section.title) + "</h2>" +
          '<span class="review-section-count">' + count + " 题</span>";
        sectionElement.appendChild(sectionHead);

        if (section.type === "material") {
          section.materials.forEach(function (material) {
            var group = document.createElement("div");
            group.className = "review-material-group";

            var panel = document.createElement("article");
            panel.className = "review-material-panel";
            var panelHead = document.createElement("div");
            panelHead.className = "review-material-panel-head";
            panelHead.innerHTML =
              '<span class="review-material-badge">共用材料</span>' +
              "<h3>" + Utils.escapeHtml(material.title) + "</h3>";
            panel.appendChild(panelHead);
            panel.appendChild(Content.render(material.content || []));
            group.appendChild(panel);

            material.questions.forEach(function (question) {
              group.appendChild(makeReviewCard(question, itemMap[question.id]));
            });
            sectionElement.appendChild(group);
          });
        } else {
          section.questions.forEach(function (question) {
            sectionElement.appendChild(makeReviewCard(question, itemMap[question.id]));
          });
        }

        content.appendChild(sectionElement);
      });
    }
  };

  function makeReviewCard(question, item) {
    var card = document.createElement("article");
    card.className = "review-card";
    card.dataset.questionId = question.id;

    var head = document.createElement("header");
    head.className = "review-head";

    var left = document.createElement("div");
    left.className = "review-head-left";

    var number = document.createElement("span");
    number.className = "review-number";
    number.textContent = String(question.displayNo);
    left.appendChild(number);

    var type = document.createElement("span");
    type.className = "review-type";
    type.textContent = Utils.questionTypeLabel(question);
    left.appendChild(type);

    if (question.materialTitle) {
      var materialRef = document.createElement("span");
      materialRef.className = "review-material-ref";
      materialRef.textContent = "所属材料：" + question.materialTitle;
      left.appendChild(materialRef);
    }

    var right = document.createElement("div");
    right.className = "review-head-right";

    var score = document.createElement("span");
    score.className = "review-score";
    score.textContent = "得分 " + Utils.formatNumber(item ? item.awarded : 0) +
      " / " + Utils.formatNumber(question.score);
    right.appendChild(score);

    var status = document.createElement("span");
    var statusLabel = "未作答";
    var statusClass = "is-unanswered";
    if (item && item.status === "correct") {
      statusLabel = "正确";
      statusClass = "is-correct";
    } else if (item && item.status === "wrong") {
      statusLabel = "错误";
      statusClass = "is-wrong";
    }
    status.className = "status-badge " + statusClass;
    status.textContent = statusLabel;
    right.appendChild(status);

    head.appendChild(left);
    head.appendChild(right);
    card.appendChild(head);

    var stem = document.createElement("div");
    stem.className = "review-stem";
    stem.appendChild(Content.render(question.stem || []));
    card.appendChild(stem);

    card.appendChild(makeReviewOptions(question, item));

    var answers = document.createElement("div");
    answers.className = "review-answer-grid";

    var user = item ? item.userAnswer : "";
    var correct = item ? item.correctAnswer : question.answer;
    var userBlock = document.createElement("div");
    userBlock.className = "review-answer is-user";
    userBlock.innerHTML =
      "<span>你的答案</span><strong>" +
      Utils.escapeHtml(Utils.formatAnswer(question, user)) +
      "</strong>";

    var correctBlock = document.createElement("div");
    correctBlock.className = "review-answer is-correct-answer";
    correctBlock.innerHTML =
      "<span>正确答案</span><strong>" +
      Utils.escapeHtml(Utils.formatAnswer(question, correct)) +
      "</strong>";

    var scoreBlock = document.createElement("div");
    scoreBlock.className = "review-answer";
    scoreBlock.innerHTML =
      "<span>本题得分</span><strong>" +
      Utils.escapeHtml(Utils.formatNumber(item ? item.awarded : 0)) +
      " / " + Utils.escapeHtml(Utils.formatNumber(question.score)) +
      "</strong>";

    answers.appendChild(userBlock);
    answers.appendChild(correctBlock);
    answers.appendChild(scoreBlock);
    card.appendChild(answers);

    var analysis = document.createElement("section");
    analysis.className = "review-analysis";
    var analysisTitle = document.createElement("h3");
    analysisTitle.textContent = "解析";
    analysis.appendChild(analysisTitle);

    if (!Array.isArray(question.analysis) || question.analysis.length === 0) {
      var empty = document.createElement("p");
      empty.className = "analysis-empty";
      empty.textContent = "暂无解析";
      analysis.appendChild(empty);
    } else {
      analysis.appendChild(Content.render(question.analysis));
    }

    card.appendChild(analysis);
    return card;
  }

  function makeReviewOptions(question, item) {
    var list = document.createElement("div");
    list.className = "review-options";

    var options = Utils.isJudgment(question)
      ? [
        { key: "A", content: [{ type: "text", html: "正确" }] },
        { key: "B", content: [{ type: "text", html: "错误" }] }
      ]
      : question.options;

    var user = item ? item.userAnswer : "";
    var correct = item ? item.correctAnswer : question.answer;
    var userKeys = Array.isArray(user) ? user : (Utils.isBlankAnswer(user) ? [] : [user]);
    var correctKeys = Array.isArray(correct) ? correct : (Utils.isBlankAnswer(correct) ? [] : [correct]);

    options.forEach(function (option) {
      var isCorrect = correctKeys.indexOf(option.key) !== -1;
      var isSelected = userKeys.indexOf(option.key) !== -1;

      var row = document.createElement("div");
      row.className = "review-option";
      if (isCorrect) row.classList.add("is-correct");
      if (isSelected) {
        row.classList.add("is-selected");
        if (!isCorrect) {
          row.classList.add("is-wrong");
        }
      }

      var key = document.createElement("span");
      key.className = "option-key";
      key.textContent = option.key;
      row.appendChild(key);

      var optionContent = document.createElement("div");
      optionContent.className = "option-content";
      optionContent.appendChild(Content.render(option.content || []));
      row.appendChild(optionContent);

      var tag = document.createElement("span");
      tag.className = "review-option-tag";
      if (isSelected) {
        tag.textContent = "你的选择";
      } else if (isCorrect) {
        tag.textContent = "正确答案";
      }
      if (tag.textContent) {
        optionContent.appendChild(tag);
      }

      list.appendChild(row);
    });

    return list;
  }

  SGCC.Result = Result;
})(window);
