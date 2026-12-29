(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Utils = SGCC.Utils;

  var Home = {
    elements: null,
    onStart: null,

    init: function (options) {
      this.elements = {
        list: options.list,
        error: options.error
      };
      this.onStart = options.onStart;

      this.elements.list.addEventListener("click", function (event) {
        var button = event.target.closest("[data-start-paper]");
        if (!button) {
          return;
        }
        var paperId = button.getAttribute("data-start-paper");
        if (this.onStart) {
          this.onStart(paperId);
        }
      }.bind(this));

      this.render();
    },

    render: function () {
      var papers = SGCC.Bank.papers || [];
      var errors = SGCC.Bank.errors || [];
      var list = this.elements.list;
      var errorBox = this.elements.error;

      if (errors.length) {
        errorBox.textContent = "题库校验发现问题：\n" + errors.join("\n");
        errorBox.hidden = false;
      } else {
        errorBox.hidden = true;
        errorBox.textContent = "";
      }

      list.innerHTML = "";

      if (!papers.length) {
        list.innerHTML = '<div class="paper-list-empty">还没有可用的试卷。</div>';
        return;
      }

      papers.forEach(function (paper) {
        list.appendChild(renderPaperCard(paper));
      });
    }
  };

  function renderPaperCard(paper) {
    var counts = paper.typeCounts || {};
    var typeSummary = [
      "单选 " + (counts.single || 0),
      "多选 " + (counts.multiple || 0),
      "判断 " + (counts.judgment || 0),
      "材料 " + (counts.material || 0)
    ].join(" · ");

    var article = document.createElement("article");
    article.className = "paper-card";

    article.innerHTML =
      '<div class="paper-card-top">' +
        '<span class="paper-tag">' + Utils.escapeHtml(paper.tag || "模拟试卷") + '</span>' +
        '<span class="paper-duration">' + Utils.escapeHtml(paper.durationMinutes) + ' 分钟</span>' +
      '</div>' +
      '<h2>' + Utils.escapeHtml(paper.title) + '</h2>' +
      '<p class="paper-intro">' + Utils.escapeHtml(paper.intro || "") + '</p>' +
      '<div class="paper-stats">' +
        '<span><strong>' + paper.totalQuestions + '</strong> 题</span>' +
        '<span><strong>' + Utils.escapeHtml(Utils.formatNumber(paper.fullScore)) + '</strong> 分</span>' +
        '<span>' + Utils.escapeHtml(typeSummary) + '</span>' +
      '</div>' +
      '<div class="paper-card-footer">' +
        '<span class="paper-note">刷新或关闭页面后不保存本次作答</span>' +
        '<button class="btn btn-primary" type="button" data-start-paper="' +
          Utils.escapeHtml(paper.id) + '">开始考试</button>' +
      '</div>';

    return article;
  }

  SGCC.Home = Home;
})(window);
