---
layout: compress
---

MathJax = {
  loader: {
    paths: {
      fonts: '{{ '/assets/js/mathjax' | relative_url }}'
    }
  },
  tex: {
    inlineMath: [
      ['$', '$'],
      ['\\(', '\\)']
    ],
    displayMath: [
      ['$$', '$$'],
      ['\\[', '\\]']
    ],
    processEscapes: true,
    tags: 'ams'
  },
  output: {
    displayOverflow: 'scroll',
    fontPath: '{{ '/assets/js/mathjax/font' | relative_url }}'
  },
  options: {
    enableEnrichment: false,
    enableSpeech: false,
    enableBraille: false,
    menuOptions: {
      settings: {
        enrich: false,
        speech: false,
        braille: false,
        assistiveMml: true
      }
    }
  }
};
