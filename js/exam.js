(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Utils = SGCC.Utils;
  var Content = SGCC.Content;

  var Exam = {
    paper: null,
    state: null,
    onSubmit: null,
    elements: null,
    cards: [],
    cardsById: {},
    answerCardButtons: {},
    markButtons: {},
    navigationLock: false,
    navigationLockTimer: null,
    flashTimer: null,
    scrollRaf: null,
    modalOpen: false,
    answerDrawerOpen: false,
    previousFocus: null,
    lastCenteredCurrent: null,

    init: function (options) {
      this.onSubmit = options.onSubmit;
      this.elements = {
        view: document.getElementById("view-exam"),
        title: document.getElementById("exam-title"),
        timer: document.getElementById("exam-timer"),
        timerBox: document.getElementById("timer-box"),
        prev: document.getElementById("prev-question"),
        next: document.getElementById("next-question"),
        currentPosition: document.getElementById("current-position"),
        submit: document.getElementById("submit-exam"),
        content: document.getElementById("exam-content"),
        answerSidebar: document.getElementById("answer-sidebar"),
        answerList: document.getElementById("answer-card-list"),
        answerDrawerToggle: document.getElementById("answer-drawer-toggle"),
        answerDrawerClose: document.getElementById("answer-drawer-close"),
        answerDrawerBackdrop: document.getElementById("answer-drawer-backdrop"),
        answeredCount: document.getElementById("answered-count"),
        totalCount: document.getElementById("total-count"),
        summaryAnswered: document.getElementById("summary-answered"),
        summaryUnanswered: document.getElementById("summary-unanswered"),
        summaryMarked: document.getElementById("summary-marked"),
        modalRoot: document.getElementById("modal-root"),
        modalBody: document.getElementById("modal-body"),
        modalCancel: document.getElementById("modal-cancel"),
        modalConfirm: document.getElementById("modal-confirm")
      };

      this.elements.prev.addEventListener("click", this.stepPrevious.bind(this));
      this.elements.next.addEventListener("click", this.stepNext.bind(this));
      this.elements.submit.addEventListener("click", this.requestSubmit.bind(this));
      this.elements.content.addEventListener("change", this.handleAnswerChange.bind(this));
      this.elements.content.addEventListener("click", this.handleContentClick.bind(this));
      this.elements.answerList.addEventListener("click", this.handleAnswerCardClick.bind(this));
      this.elements.answerDrawerToggle.addEventListener("click", function () {
        if (this.answerDrawerOpen) {
          this.closeAnswerDrawer();
        } else {
          this.openAnswerDrawer();
        }
      }.bind(this));
      this.elements.answerDrawerClose.addEventListener("click", function () {
        this.closeAnswerDrawer();
      }.bind(this));
      this.elements.answerDrawerBackdrop.addEventListener("click", function () {
        this.closeAnswerDrawer();
      }.bind(this));

      this.answerDrawerQuery = global.matchMedia("(max-width: 1100px)");
      var handleDrawerBreakpoint = function (event) {
        if (!event.matches) {
          this.closeAnswerDrawer({ restoreFocus: false });
        }
      }.bind(this);
      if (this.answerDrawerQuery.addEventListener) {
        this.answerDrawerQuery.addEventListener("change", handleDrawerBreakpoint);
      } else if (this.answerDrawerQuery.addListener) {
        this.answerDrawerQuery.addListener(handleDrawerBreakpoint);
      }

      this.elements.modalCancel.addEventListener("click", function () {
        this.closeModal();
      }.bind(this));
      this.elements.modalConfirm.addEventListener("click", this.confirmSubmit.bind(this));
      this.elements.modalRoot.addEventListener("click", function (event) {
        if (event.target.matches("[data-modal-close]")) {
          this.closeModal();
        }
      }.bind(this));

      document.addEventListener("keydown", this.handleKeydown.bind(this));
      document.addEventListener("visibilitychange", this.handleVisibilityChange.bind(this));
      global.addEventListener("scroll", this.handleWindowScroll.bind(this), { passive: true });
      global.addEventListener("wheel", this.releaseNavigationLock.bind(this), { passive: true });
      global.addEventListener("touchmove", this.releaseNavigationLock.bind(this), { passive: true });
      global.addEventListener("scrollend", this.releaseNavigationLock.bind(this));
    },

    start: function (paper) {
      if (!paper) {
        return;
      }
      this.stopTimer();
      this.closeModal(true);
      this.closeAnswerDrawer({ restoreFocus: false });
      this.paper = paper;

      var now = Date.now();
      this.state = {
        answers: {},
        marked: new Set(),
        currentId: paper.allQuestions.length ? paper.allQuestions[0].id : null,
        startedAt: now,
        deadlineAt: now + Number(paper.durationMinutes) * 60 * 1000,
        submitted: false,
        submitting: false,
        finishedAt: 0,
        reason: null,
        timerId: null
      };

      this.navigationLock = false;
      this.lastCenteredCurrent = null;
      this.cards = [];
      this.cardsById = {};
      this.answerCardButtons = {};
      this.markButtons = {};

      this.renderHeader();
      this.renderExam();
      this.renderAnswerCard();

      SGCC.App.showView("exam");
      global.scrollTo(0, 0);

      if (paper.allQuestions.length) {
        this.setCurrent(paper.allQuestions[0].id, {
          scroll: false,
          flash: false,
          refresh: true
        });
      } else {
        this.refreshUI();
      }

      this.updateTimer();
      this.startTimer();
    },

    renderHeader: function () {
      var paper = this.paper;
      this.elements.title.textContent = paper.title;
      this.elements.totalCount.textContent = String(paper.totalQuestions);
      this.elements.timerBox.classList.remove("is-warning");
    },

    renderExam: function () {
      var self = this;
      var paper = this.paper;
      var content = this.elements.content;
      content.innerHTML = "";

      var intro = document.createElement("div");
      intro.className = "exam-intro";
      intro.textContent =
        "本卷共 " + paper.totalQuestions + " 题，考试时间 " + paper.durationMinutes +
        " 分钟。全部题目已展开；上下滚动或用答题卡定位，当前题会以绿色高亮。";
      content.appendChild(intro);

      paper.sections.forEach(function (section) {
        var sectionElement = document.createElement("section");
        sectionElement.className = "exam-section";
        sectionElement.dataset.sectionId = section.id;

        var sectionCount = countSectionQuestions(section);
        var sectionHead = document.createElement("div");
        sectionHead.className = "exam-section-head";
        sectionHead.innerHTML =
          "<h2>" + Utils.escapeHtml(section.title) + "</h2>" +
          '<span class="section-count">' + sectionCount + " 题</span>";
        sectionElement.appendChild(sectionHead);

        if (section.type === "material") {
          section.materials.forEach(function (material) {
            var group = document.createElement("div");
            group.className = "material-group";
            group.dataset.materialId = material.id;

            var panel = document.createElement("article");
            panel.className = "material-panel";
            panel.id = "material-" + material.id;

            var panelHead = document.createElement("div");
            panelHead.className = "material-panel-head";
            panelHead.innerHTML =
              '<span class="material-panel-label">共用材料</span>' +
              "<h3>" + Utils.escapeHtml(material.title) + "</h3>";

            var materialContent = Content.render(material.content || []);
            panel.appendChild(panelHead);
            panel.appendChild(materialContent);
            group.appendChild(panel);

            material.questions.forEach(function (question) {
              group.appendChild(self.renderQuestionCard(question));
            });

            sectionElement.appendChild(group);
          });
        } else {
          section.questions.forEach(function (question) {
            sectionElement.appendChild(self.renderQuestionCard(question));
          });
        }

        content.appendChild(sectionElement);
      });
    },

    renderQuestionCard: function (question) {
      var self = this;
      var card = document.createElement("article");
      card.className = "question-card";
      card.id = "question-" + question.id;
      card.dataset.questionId = question.id;
      card.dataset.displayNo = String(question.displayNo);

      var head = document.createElement("header");
      head.className = "question-head";

      var left = document.createElement("div");
      left.className = "question-head-left";

      var number = document.createElement("span");
      number.className = "question-number";
      number.textContent = String(question.displayNo);
      left.appendChild(number);

      var type = document.createElement("span");
      type.className = "question-type";
      type.textContent = Utils.questionTypeLabel(question);
      left.appendChild(type);

      if (question.materialTitle) {
        var materialLabel = document.createElement("span");
        materialLabel.className = "question-material-label";
        materialLabel.textContent = "材料：" + question.materialTitle;
        left.appendChild(materialLabel);
      }

      var right = document.createElement("div");
      right.className = "question-head-right";

      var score = document.createElement("span");
      score.className = "question-score";
      score.textContent = Utils.formatNumber(question.score) + " 分";

      var markButton = document.createElement("button");
      markButton.className = "mark-btn";
      markButton.type = "button";
      markButton.dataset.markQuestion = question.id;
      markButton.setAttribute("aria-pressed", "false");
      markButton.setAttribute("title", "标记本题");
      markButton.innerHTML =
        '<span class="flag-icon" aria-hidden="true">⚑</span><span class="mark-label">标记</span>';

      right.appendChild(score);
      right.appendChild(markButton);
      head.appendChild(left);
      head.appendChild(right);
      card.appendChild(head);

      var body = document.createElement("div");
      body.className = "question-content";
      body.appendChild(Content.render(question.stem || []));
      card.appendChild(body);

      card.appendChild(this.renderOptions(question));

      var hint = document.createElement("p");
      hint.className = "question-hint";
      hint.textContent = Utils.answerHint(question);
      card.appendChild(hint);

      this.cards.push(card);
      this.cardsById[question.id] = card;
      this.markButtons[question.id] = markButton;

      return card;
    },

    renderOptions: function (question) {
      var multiple = Utils.isMultiple(question);
      var options = Utils.isJudgment(question)
        ? [
          { key: "A", content: [{ type: "text", html: "正确" }] },
          { key: "B", content: [{ type: "text", html: "错误" }] }
        ]
        : question.options;

      var list = document.createElement("div");
      list.className = "option-list";
      list.setAttribute("role", multiple ? "group" : "radiogroup");
      list.setAttribute("aria-label", "第 " + question.displayNo + " 题选项");

      var stored = this.state.answers[question.id];
      var storedBlank = Utils.isBlankAnswer(stored);

      options.forEach(function (option) {
        var label = document.createElement("label");
        label.className = "option" + (multiple ? " option--multi" : "");

        var input = document.createElement("input");
        input.type = multiple ? "checkbox" : "radio";
        input.name = "answer-" + question.id;
        input.value = option.key;
        input.dataset.answerInput = "true";
        input.dataset.questionId = question.id;
        input.checked = !storedBlank && (
          multiple
            ? Array.isArray(stored) && stored.indexOf(option.key) !== -1
            : stored === option.key
        );

        var key = document.createElement("span");
        key.className = "option-key";
        key.textContent = option.key;

        var optionContent = document.createElement("div");
        optionContent.className = "option-content";
        optionContent.appendChild(Content.render(option.content || []));

        label.appendChild(input);
        label.appendChild(key);
        label.appendChild(optionContent);
        list.appendChild(label);
      });

      return list;
    },

    renderAnswerCard: function () {
      var self = this;
      var list = this.elements.answerList;
      list.innerHTML = "";
      this.answerCardButtons = {};

      this.paper.sections.forEach(function (section) {
        var sectionElement = document.createElement("section");
        sectionElement.className = "answer-section";

        var title = document.createElement("h3");
        title.className = "answer-section-title";
        title.textContent = section.title;
        sectionElement.appendChild(title);

        if (section.type === "material") {
          section.materials.forEach(function (material) {
            var groupTitle = document.createElement("div");
            groupTitle.className = "answer-material-title";
            groupTitle.textContent = material.title;
            sectionElement.appendChild(groupTitle);

            var grid = document.createElement("div");
            grid.className = "answer-grid";
            material.questions.forEach(function (question) {
              grid.appendChild(self.renderAnswerButton(question));
            });
            sectionElement.appendChild(grid);
          });
        } else {
          var grid = document.createElement("div");
          grid.className = "answer-grid";
          section.questions.forEach(function (question) {
            grid.appendChild(self.renderAnswerButton(question));
          });
          sectionElement.appendChild(grid);
        }

        list.appendChild(sectionElement);
      });
    },

    renderAnswerButton: function (question) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "answer-item";
      button.dataset.answerCard = question.id;
      button.textContent = String(question.displayNo);
      button.setAttribute("title", "第 " + question.displayNo + " 题");
      button.setAttribute("aria-label", "第 " + question.displayNo + " 题：" + Utils.questionTypeLabel(question));
      this.answerCardButtons[question.id] = button;
      return button;
    },

    handleAnswerChange: function (event) {
      if (!this.state || this.state.submitted) {
        return;
      }
      var input = event.target.closest("[data-answer-input]");
      if (!input) {
        return;
      }

      var card = input.closest(".question-card");
      var questionId = card.dataset.questionId;
      var question = this.findQuestion(questionId);
      if (!question) {
        return;
      }

      if (Utils.isMultiple(question)) {
        var selected = Array.prototype.slice.call(
          card.querySelectorAll('[data-answer-input]:checked')
        ).map(function (item) {
          return item.value;
        });
        if (selected.length) {
          this.state.answers[questionId] = Utils.normalizeAnswer(question, selected);
        } else {
          delete this.state.answers[questionId];
        }
      } else {
        this.state.answers[questionId] = Utils.normalizeAnswer(question, input.value);
      }

      if (this.state.currentId !== questionId) {
        this.setCurrent(questionId, { scroll: false, flash: false });
      } else {
        this.refreshUI();
      }
    },

    handleContentClick: function (event) {
      if (!this.state || this.state.submitted) {
        return;
      }
      var markButton = event.target.closest("[data-mark-question]");
      if (markButton) {
        event.preventDefault();
        var markQuestionId = markButton.getAttribute("data-mark-question");

        if (this.state.marked.has(markQuestionId)) {
          this.state.marked.delete(markQuestionId);
        } else {
          this.state.marked.add(markQuestionId);
        }

        if (this.state.currentId !== markQuestionId) {
          this.setCurrent(markQuestionId, { scroll: false, flash: false });
        } else {
          this.refreshUI();
        }
        return;
      }

      var card = event.target.closest(".question-card");
      if (!card) {
        return;
      }
      var questionId = card.dataset.questionId;
      if (questionId && this.state.currentId !== questionId) {
        this.setCurrent(questionId, { scroll: false, flash: false });
      }
    },

    handleAnswerCardClick: function (event) {
      if (!this.state || this.state.submitted) {
        return;
      }
      var button = event.target.closest("[data-answer-card]");
      if (!button) {
        return;
      }
      this.closeAnswerDrawer({ restoreFocus: false });
      this.setCurrent(button.getAttribute("data-answer-card"), {
        scroll: true,
        flash: true
      });
    },

    isNarrowLayout: function () {
      return this.answerDrawerQuery && this.answerDrawerQuery.matches;
    },

    openAnswerDrawer: function () {
      if (!this.isNarrowLayout() || !this.state || this.state.submitted) {
        return;
      }
      if (this.answerDrawerOpen) {
        return;
      }

      this.answerDrawerOpen = true;
      this.elements.answerSidebar.classList.add("is-open");
      this.elements.answerDrawerBackdrop.hidden = false;
      this.elements.answerDrawerToggle.setAttribute("aria-expanded", "true");
      document.body.classList.add("is-answer-drawer-open");
      if (this.state.currentId) {
        this.keepCurrentAnswerVisible(this.state.currentId);
      }
      global.requestAnimationFrame(function () {
        if (this.answerDrawerOpen) {
          this.elements.answerDrawerClose.focus({ preventScroll: true });
        }
      }.bind(this));
    },

    closeAnswerDrawer: function (options) {
      var settings = options || {};
      if (!this.answerDrawerOpen) {
        return;
      }

      this.answerDrawerOpen = false;
      this.elements.answerSidebar.classList.remove("is-open");
      this.elements.answerDrawerBackdrop.hidden = true;
      this.elements.answerDrawerToggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("is-answer-drawer-open");
      if (settings.restoreFocus !== false) {
        this.elements.answerDrawerToggle.focus({ preventScroll: true });
      }
    },

    stepPrevious: function () {
      this.step(-1);
    },

    stepNext: function () {
      this.step(1);
    },

    step: function (direction) {
      if (!this.state || this.state.submitted) {
        return;
      }
      var questions = this.paper.allQuestions;
      var index = questions.findIndex(function (question) {
        return question.id === this.state.currentId;
      }, this);
      if (index === -1) {
        index = 0;
      }
      var target = questions[index + direction];
      if (!target) {
        return;
      }
      this.setCurrent(target.id, {
        scroll: true,
        flash: true
      });
    },

    setCurrent: function (questionId, options) {
      if (!this.state || this.state.submitted) {
        return;
      }
      var settings = options || {};
      if (!this.cardsById[questionId]) {
        return;
      }

      var changed = this.state.currentId !== questionId;
      this.state.currentId = questionId;

      if (changed || settings.refresh) {
        this.refreshUI();
      }

      if (settings.flash) {
        this.flashQuestion(questionId);
      }

      if (settings.scroll) {
        var card = this.cardsById[questionId];
        this.lockNavigation();
        card.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      }
    },

    flashQuestion: function (questionId) {
      var card = this.cardsById[questionId];
      if (!card) {
        return;
      }

      if (this.flashTimer) {
        global.clearTimeout(this.flashTimer);
      }
      Array.prototype.forEach.call(this.cards, function (item) {
        item.classList.remove("is-flash");
      });
      card.classList.add("is-flash");

      this.flashTimer = global.setTimeout(function () {
        card.classList.remove("is-flash");
        this.flashTimer = null;
      }.bind(this), 800);
    },

    refreshUI: function () {
      if (!this.state || !this.paper) {
        return;
      }

      var currentId = this.state.currentId;
      this.cards.forEach(function (card) {
        card.classList.toggle("is-current", card.dataset.questionId === currentId);
      });

      var unanswered = 0;
      var answered = 0;
      this.paper.allQuestions.forEach(function (question) {
        var answer = Utils.normalizeAnswer(question, this.state.answers[question.id]);
        var blank = Utils.isBlankAnswer(answer);
        if (blank) {
          unanswered += 1;
        } else {
          answered += 1;
        }

        var button = this.answerCardButtons[question.id];
        if (button) {
          button.classList.toggle("is-answered", !blank);
          button.classList.toggle("is-current", question.id === currentId);
          button.classList.toggle("is-marked", this.state.marked.has(question.id));
          button.setAttribute("aria-current", question.id === currentId ? "true" : "false");
          button.setAttribute(
            "title",
            "第 " + question.displayNo + " 题 · " +
              (blank ? "未答" : "已答") +
              (this.state.marked.has(question.id) ? " · 已标记" : "")
          );
        }

        var markButton = this.markButtons[question.id];
        if (markButton) {
          var marked = this.state.marked.has(question.id);
          markButton.classList.toggle("is-marked", marked);
          markButton.setAttribute("aria-pressed", marked ? "true" : "false");
          markButton.setAttribute("title", marked ? "取消标记" : "标记本题");
          var label = markButton.querySelector(".mark-label");
          if (label) {
            label.textContent = marked ? "已标记" : "标记";
          }
        }
      }, this);

      var total = this.paper.totalQuestions;
      this.elements.answeredCount.textContent = String(answered);
      this.elements.summaryAnswered.textContent = String(answered);
      this.elements.summaryUnanswered.textContent = String(unanswered);
      this.elements.summaryMarked.textContent = String(this.state.marked.size);
      this.updateNavigation();

      if (this.lastCenteredCurrent !== currentId) {
        this.keepCurrentAnswerVisible(currentId);
        this.lastCenteredCurrent = currentId;
      }
    },

    updateNavigation: function () {
      if (!this.state || !this.paper) {
        return;
      }
      var questions = this.paper.allQuestions;
      var index = questions.findIndex(function (question) {
        return question.id === this.state.currentId;
      }, this);
      if (index === -1) {
        index = 0;
      }
      this.elements.currentPosition.textContent = (index + 1) + " / " + questions.length;
      this.elements.prev.disabled = index <= 0;
      this.elements.next.disabled = index >= questions.length - 1;
    },

    keepCurrentAnswerVisible: function (questionId) {
      var button = this.answerCardButtons[questionId];
      var list = this.elements.answerList;
      if (!button || !list) {
        return;
      }
      var listRect = list.getBoundingClientRect();
      var buttonRect = button.getBoundingClientRect();
      if (buttonRect.top < listRect.top + 4) {
        list.scrollTop += buttonRect.top - listRect.top - 4;
      } else if (buttonRect.bottom > listRect.bottom - 4) {
        list.scrollTop += buttonRect.bottom - listRect.bottom + 4;
      }
    },

    findQuestion: function (questionId) {
      return this.paper.allQuestions.find(function (question) {
        return question.id === questionId;
      }) || null;
    },

    lockNavigation: function () {
      this.navigationLock = true;
      if (this.navigationLockTimer) {
        global.clearTimeout(this.navigationLockTimer);
      }
      this.navigationLockTimer = global.setTimeout(function () {
        this.navigationLock = false;
        this.syncCurrentFromScroll();
      }.bind(this), 1600);
    },

    releaseNavigationLock: function () {
      if (!this.navigationLock) {
        return;
      }
      this.navigationLock = false;
      if (this.navigationLockTimer) {
        global.clearTimeout(this.navigationLockTimer);
        this.navigationLockTimer = null;
      }
      this.scheduleScrollSync();
    },

    handleWindowScroll: function () {
      if (!this.state || this.state.submitted || document.body.dataset.view !== "exam") {
        return;
      }
      if (this.navigationLock) {
        return;
      }
      this.scheduleScrollSync();
    },

    scheduleScrollSync: function () {
      if (this.scrollRaf) {
        return;
      }
      this.scrollRaf = global.requestAnimationFrame(function () {
        this.scrollRaf = null;
        this.syncCurrentFromScroll();
      }.bind(this));
    },

    syncCurrentFromScroll: function () {
      if (!this.state || this.state.submitted || this.navigationLock) {
        return;
      }
      if (document.body.dataset.view !== "exam") {
        return;
      }

      var reference = global.innerHeight * 0.5;
      var containing = null;
      var next = null;

      for (var index = 0; index < this.cards.length; index += 1) {
        var card = this.cards[index];
        var rect = card.getBoundingClientRect();
        if (rect.top <= reference && rect.bottom >= reference) {
          containing = card;
          break;
        }
        if (!next && rect.top > reference) {
          next = card;
        }
      }

      var target = containing || next || this.cards[this.cards.length - 1];
      if (target) {
        var questionId = target.dataset.questionId;
        if (questionId && questionId !== this.state.currentId) {
          this.setCurrent(questionId, {
            scroll: false,
            flash: false
          });
        }
      }
    },

    startTimer: function () {
      this.stopTimer();
      if (!this.state || this.state.submitted) {
        return;
      }
      this.state.timerId = global.setInterval(this.updateTimer.bind(this), 250);
    },

    stopTimer: function () {
      if (this.state && this.state.timerId) {
        global.clearInterval(this.state.timerId);
        this.state.timerId = null;
      }
    },

    updateTimer: function () {
      if (!this.state || this.state.submitted) {
        return;
      }
      var remainingMs = this.state.deadlineAt - Date.now();
      if (remainingMs <= 0) {
        this.elements.timer.textContent = "00:00:00";
        this.elements.timerBox.classList.add("is-warning");
        if (!this.state.submitting) {
          this.submit("timeout");
        }
        return;
      }

      var seconds = Math.ceil(remainingMs / 1000);
      this.elements.timer.textContent = Utils.formatCountdown(seconds);
      this.elements.timerBox.classList.toggle("is-warning", remainingMs <= 5 * 60 * 1000);
    },

    handleVisibilityChange: function () {
      if (!document.hidden) {
        this.updateTimer();
      }
    },

    getCounts: function () {
      var total = this.paper.totalQuestions;
      var unanswered = 0;
      this.paper.allQuestions.forEach(function (question) {
        var answer = Utils.normalizeAnswer(question, this.state.answers[question.id]);
        if (Utils.isBlankAnswer(answer)) {
          unanswered += 1;
        }
      }, this);
      return {
        total: total,
        answered: total - unanswered,
        unanswered: unanswered,
        marked: this.state.marked.size
      };
    },

    requestSubmit: function () {
      if (!this.state || this.state.submitted || this.state.submitting || this.modalOpen) {
        return;
      }
      this.openSubmitModal();
    },

    openSubmitModal: function () {
      if (!this.state) {
        return;
      }
      this.closeAnswerDrawer({ restoreFocus: false });
      var counts = this.getCounts();
      var body = "";

      if (counts.unanswered > 0) {
        body =
          "<p>当前已完成 <strong>" + counts.answered + "</strong> 题，还有 <strong>" +
          counts.unanswered + "</strong> 题未作答。</p>" +
          "<p>交卷后将立即判分，无法再修改答案。</p>";
      } else {
        body = "<p>本卷 <strong>" + counts.total + "</strong> 题已全部作答。</p>";
      }

      if (counts.marked > 0) {
        body += "<p>已标记 <strong>" + counts.marked + "</strong> 题。</p>";
      }

      this.elements.modalBody.innerHTML = body;
      this.previousFocus = document.activeElement;
      this.modalOpen = true;
      this.elements.modalRoot.hidden = false;
      document.body.classList.add("is-modal-open");
      this.elements.modalCancel.focus();
    },

    closeModal: function (skipRestoreFocus) {
      if (!this.modalOpen && this.elements.modalRoot.hidden) {
        return;
      }
      this.modalOpen = false;
      this.elements.modalRoot.hidden = true;
      document.body.classList.remove("is-modal-open");
      if (!skipRestoreFocus && this.previousFocus && document.contains(this.previousFocus)) {
        this.previousFocus.focus();
      }
      this.previousFocus = null;
    },

    confirmSubmit: function () {
      this.submit("manual");
    },

    submit: function (reason) {
      if (!this.state || this.state.submitting || this.state.submitted) {
        return;
      }
      this.state.submitting = true;
      this.state.finishedAt = Date.now();
      this.state.reason = reason;
      this.stopTimer();
      this.closeModal(true);
      this.closeAnswerDrawer({ restoreFocus: false });
      this.state.submitted = true;

      var result = SGCC.Grader.grade(this.paper, this.state, reason);
      if (this.onSubmit) {
        this.onSubmit(result, this.paper);
      }
    },

    handleKeydown: function (event) {
      if (!this.modalOpen) {
        if (!this.answerDrawerOpen) {
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          this.closeAnswerDrawer();
          return;
        }
        if (event.key === "Tab") {
          var drawerFocusable = Array.prototype.slice.call(
            this.elements.answerSidebar.querySelectorAll(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          );
          if (!drawerFocusable.length) {
            return;
          }
          var drawerIndex = drawerFocusable.indexOf(document.activeElement);
          if (event.shiftKey) {
            if (drawerIndex <= 0) {
              event.preventDefault();
              drawerFocusable[drawerFocusable.length - 1].focus();
            }
          } else if (drawerIndex === -1 || drawerIndex === drawerFocusable.length - 1) {
            event.preventDefault();
            drawerFocusable[0].focus();
          }
        }
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        this.closeModal();
        return;
      }
      if (event.key === "Tab") {
        var focusable = [
          this.elements.modalCancel,
          this.elements.modalConfirm
        ];
        var currentIndex = focusable.indexOf(document.activeElement);
        if (currentIndex === -1) {
          event.preventDefault();
          focusable[0].focus();
          return;
        }
        if (event.shiftKey) {
          event.preventDefault();
          focusable[(currentIndex + focusable.length - 1) % focusable.length].focus();
        } else {
          event.preventDefault();
          focusable[(currentIndex + 1) % focusable.length].focus();
        }
      }
    }
  };

  function countSectionQuestions(section) {
    if (section.type === "material") {
      return section.materials.reduce(function (total, material) {
        return total + (material.questions ? material.questions.length : 0);
      }, 0);
    }
    return section.questions ? section.questions.length : 0;
  }

  SGCC.Exam = Exam;
})(window);
