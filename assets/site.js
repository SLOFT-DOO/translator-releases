// Theme toggle (remembered per browser), copy buttons on code blocks, the docs menu on phones,
// and the review example on the landing page.
(function () {
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem('translation-app-theme');
    if (saved) root.setAttribute('data-theme', saved);
  } catch (error) {}

  document.addEventListener('DOMContentLoaded', function () {
    var themeButton = document.querySelector('.theme');
    if (themeButton)
      themeButton.addEventListener('click', function () {
        var current = root.getAttribute('data-theme');
        var isDark = current
          ? current === 'dark'
          : matchMedia('(prefers-color-scheme: dark)').matches;
        var next = isDark ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try {
          localStorage.setItem('translation-app-theme', next);
        } catch (error) {}
      });

    document.querySelectorAll('pre').forEach(function (pre) {
      if (pre.closest('[data-demo]')) return;
      var button = document.createElement('button');
      button.className = 'copy';
      button.type = 'button';
      button.textContent = 'Copy';
      button.addEventListener('click', function () {
        var text = (pre.querySelector('code') || pre).innerText.trim();
        var done = function () {
          button.textContent = 'Copied';
          setTimeout(function () {
            button.textContent = 'Copy';
          }, 1400);
        };
        try {
          navigator.clipboard.writeText(text).then(done, function () {
            select(pre);
          });
        } catch (error) {
          select(pre);
        }
      });
      pre.appendChild(button);
    });

    function select(element) {
      var range = document.createRange();
      range.selectNodeContents(element);
      var selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }

    var sideToggle = document.querySelector('.side-toggle');
    if (sideToggle)
      sideToggle.addEventListener('click', function () {
        var isOpen = sideToggle.closest('.side').classList.toggle('open');
        sideToggle.setAttribute('aria-expanded', isOpen);
      });

    var demo = document.querySelector('[data-demo]');
    if (demo) reviewDemo(demo);
  });

  // A small copy of the review window: Claude's drafts, the checks before an approval, the lines
  // of the status file that an upload writes, and the title of the commit.
  function reviewDemo(element) {
    var TEXTS = [
      {
        id: 'missedClockIn',
        source: 'Missed Clock-in',
        translation: '',
        status: 'new',
        draft: 'Entrada no registrada',
      },
      {
        id: 'welcomeBack',
        source: 'Welcome back, {$NAME}',
        translation: '',
        status: 'new',
        draft: 'Bienvenido de nuevo',
      },
      {
        id: 'noItems',
        source: 'No items found',
        translation: 'No hay elementos',
        status: 'draft',
        draft: null,
      },
      {
        id: 'absenteeism',
        source: 'Absenteeism',
        translation: 'Ausentismo',
        status: 'flagged',
        draft: null,
        note: 'ana: In Spain it is «Absentismo»',
      },
    ];
    var LABELS = { new: 'New', draft: 'Draft', approved: 'Approved', flagged: 'Flagged' };
    var texts, selected, uploaded;

    var list = element.querySelector('tbody');
    var source = element.querySelector('[data-source]');
    var draftBox = element.querySelector('.draft');
    var draftText = element.querySelector('[data-draft]');
    var input = element.querySelector('textarea');
    var problem = element.querySelector('.problem');
    var review = element.querySelector('.demo-review');
    var count = element.querySelector('.count');
    var uploadButton = element.querySelector('[data-act=upload]');

    function reset() {
      texts = TEXTS.map(function (text) {
        return Object.assign({ isPending: false, origin: null }, text);
      });
      selected = 0;
      uploaded = null;
      render();
    }

    function escape(text) {
      return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    }

    // Not the app's SHA-256, only a stand-in that changes when either text changes.
    function fingerprint(sourceText, translation) {
      var text = sourceText + '\u0000' + translation;
      var first = 0x811c9dc5;
      var second = 0x01000193;
      for (var index = 0; index < text.length; index += 1) {
        first = Math.imul(first ^ text.charCodeAt(index), 16777619) >>> 0;
        second = Math.imul(second + text.charCodeAt(index), 2246822519) >>> 0;
      }
      return (
        ('00000000' + first.toString(16)).slice(-8) + ('00000000' + second.toString(16)).slice(-8)
      );
    }

    function placeholders(text) {
      return text.match(/\{\$[A-Z_]+\}/g) || [];
    }

    function problemOf(text, translation) {
      if (translation.trim() === '') return 'Write a translation first.';
      var missing = placeholders(text.source).filter(function (name) {
        return translation.indexOf(name) === -1;
      });
      if (missing.length) return 'Keep ' + missing.join(', ') + ' from the English text.';
      return '';
    }

    function pending() {
      return texts.filter(function (text) {
        return text.isPending;
      });
    }

    function statusLine(text) {
      var key = '<span class="s">"' + text.id + '"</span>';
      var fields =
        '<span class="f">"status"</span>: <span class="s">"approved"</span>, ' +
        '<span class="f">"fingerprint"</span>: <span class="s">"' +
        fingerprint(text.source, text.translation) +
        '"</span>, ' +
        '<span class="f">"by"</span>: <span class="s">"you"</span>, ' +
        '<span class="f">"origin"</span>: <span class="s">"' +
        text.origin +
        '"</span>';
      return key + ': { ' + fields + ' }';
    }

    function renderList() {
      list.innerHTML = '';
      texts.forEach(function (text, index) {
        var row = document.createElement('tr');
        if (index === selected) row.className = 'on';
        var translation = text.translation
          ? escape(text.translation)
          : '<span class="none">No translation</span>';
        var extra = '';
        if (text.isPending) extra = '<span class="pending">Approved, not uploaded</span>';
        else if (text.draft && !text.translation)
          extra = '<span class="pending">Claude’s draft ready</span>';
        row.innerHTML =
          '<td><button type="button">' +
          escape(text.source) +
          '</button></td>' +
          '<td><button type="button">' +
          translation +
          '</button></td>' +
          '<td><button type="button"><span class="chip ' +
          text.status +
          '">' +
          LABELS[text.status] +
          '</span>' +
          extra +
          '</button></td>';
        row.querySelectorAll('button').forEach(function (button) {
          button.setAttribute('aria-label', 'Open «' + text.source + '»');
          button.addEventListener('click', function () {
            selected = index;
            problem.textContent = '';
            render();
          });
        });
        list.appendChild(row);
      });
    }

    function renderEditor() {
      var text = texts[selected];
      source.textContent = text.source;
      draftBox.hidden = !text.draft || text.isPending;
      draftText.textContent = text.draft || '';
      input.value = text.translation;
      if (text.status === 'flagged' && !text.isPending && !problem.textContent)
        problem.textContent = 'Flagged. ' + text.note;
    }

    function renderReview() {
      var lines = pending().map(statusLine);
      var number = lines.length;
      count.textContent = number
        ? number + ' text' + (number === 1 ? '' : 's') + ' ready to upload'
        : 'Nothing to upload';
      count.classList.toggle('none', !number);
      uploadButton.disabled = !number;
      uploadButton.textContent = 'Upload' + (number ? ' (' + number + ')' : '');
      if (number) {
        review.innerHTML =
          '<div class="file">locale/es.status.json, the lines this upload writes</div><pre><code>' +
          lines.join('\n') +
          '</code></pre>';
      } else if (uploaded) {
        review.innerHTML =
          '<div class="done"><b>' +
          escape(uploaded.title) +
          '</b>' +
          '<span>One signed commit by you on <code>translations/es/' +
          uploaded.id +
          '</code>.</span>' +
          '<span>Pull request #58 is open. A maintainer reviews and merges it.</span></div>';
      } else {
        review.innerHTML =
          '<p class="empty">Nothing approved yet. Take Claude’s draft, fix it, and approve it.</p>';
      }
    }

    function render() {
      renderList();
      renderEditor();
      renderReview();
    }

    element.querySelector('[data-act=use]').addEventListener('click', function () {
      var text = texts[selected];
      input.value = text.draft;
      text.origin = 'claude';
      problem.textContent = '';
      input.focus();
    });

    function approve() {
      var text = texts[selected];
      var translation = input.value.trim();
      var found = problemOf(text, translation);
      problem.textContent = found;
      if (found) return;
      if (text.origin === null || translation !== text.draft) text.origin = 'person';
      text.translation = translation;
      text.isPending = true;
      uploaded = null;
      var next = texts.findIndex(function (other) {
        return !other.isPending && other.status !== 'approved';
      });
      if (next !== -1) selected = next;
      render();
    }

    element.querySelector('[data-act=approve]').addEventListener('click', approve);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        approve();
      }
    });
    input.addEventListener('input', function () {
      problem.textContent = '';
    });

    uploadButton.addEventListener('click', function () {
      var number = pending().length;
      var stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z-you';
      uploaded = { title: 'Spanish: ' + number + ' approved', id: stamp };
      texts.forEach(function (text) {
        if (text.isPending) text.status = 'approved';
        text.isPending = false;
      });
      render();
    });

    var resetButton = document.querySelector('[data-act=reset]');
    if (resetButton) resetButton.addEventListener('click', reset);
    reset();
  }
})();
