# Script to convert old card structure to new 16:9 card structure
# Pattern 1: Handle cards with title first, video-placeholder, then description
/<div class="card-style">/{
N
N
N
s/<div class="card-style">\n[[:space:]]*<h3 class="text-xl font-bold text-\[var(--color-dark-grey)\] mb-4">\([^<]*\)<\/h3>\n[[:space:]]*<div class="video-placeholder"\([^>]*\)><\/div>\n[[:space:]]*<p class="text-gray-700 mt-4">\([^<]*\)<\/p>/<article class="card-style" role="article" aria-label="\1 학습 카드">\n                        <div class="card-image-container yoga-teaser-bg">\n                            <div class="video-placeholder"\2 style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;"><\/div>\n                        <\/div>\n                        <div class="card-content content-variant">\n                            <h3 class="card-title">\1<\/h3>\n                            <div class="card-description line-clamp-2">\n                                <p>\3<\/p>\n                            <\/div>\n                        <\/div>/
}
