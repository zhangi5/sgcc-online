(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};

  var App = {
    init: function () {
      SGCC.Bank.init(global.EXAM_BANK);

      SGCC.Home.init({
        list: document.getElementById("paper-list"),
        error: document.getElementById("bank-error"),
        onStart: function (paperId) {
          var paper = SGCC.Bank.getPaper(paperId);
          if (paper) {
            SGCC.Exam.start(paper);
          }
        }
      });

      SGCC.Exam.init({
        onSubmit: function (result, paper) {
          SGCC.Result.show(paper, result);
          App.showView("result");
        }
      });

      SGCC.Result.init({
        onHome: function () {
          App.showView("home");
        }
      });

      App.showView("home");
    },

    showView: function (viewName) {
      var target = document.getElementById("view-" + viewName);
      if (!target) {
        return;
      }

      Array.prototype.forEach.call(document.querySelectorAll(".view"), function (view) {
        view.hidden = view !== target;
      });

      document.body.dataset.view = viewName;
      global.scrollTo(0, 0);
    }
  };

  SGCC.App = App;

  document.addEventListener("DOMContentLoaded", function () {
    App.init();
  });
})(window);
