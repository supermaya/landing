#!/usr/bin/env python3
"""
Script to update all content page cards to proper 16:9 structure
Updates index.html and public/index.html
"""

import re
import sys

def convert_old_card_to_new(match):
    """Convert old card structure to new 16:9 structure"""
    title = match.group(1)
    video_style = match.group(2)
    description = match.group(3)

    # Determine background class based on context (can be refined)
    bg_class = "yoga-teaser-bg"  # Default, will be context-aware in actual implementation

    new_card = f'''<article class="card-style" role="article" aria-label="{title} 학습 카드">
                        <div class="card-image-container {bg_class}">
                            <div class="video-placeholder" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; {video_style}"></div>
                        </div>
                        <div class="card-content content-variant">
                            <h3 class="card-title">{title}</h3>
                            <div class="card-description line-clamp-2">
                                <p>{description}</p>
                            </div>
                        </div>
                    </article>'''
    return new_card

def update_content_pages(filepath):
    """Update all content page cards in the file"""

    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Pattern for old card structure: <div class="card-style"> with title, video, description
    pattern = r'<div class="card-style">\s*<h3 class="text-xl font-bold text-\[var\(--color-dark-grey\)\] mb-4">([^<]+)</h3>\s*<div class="video-placeholder"([^>]+)></div>\s*<p class="text-gray-700 mt-4">([^<]+)</p>\s*</div>'

    # Replace all occurrences
    updated_content = re.sub(pattern, convert_old_card_to_new, content)

    # Write back
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(updated_content)

    print(f"Updated {filepath}")

if __name__ == "__main__":
    files = [
        r"D:\98_Project\Landing\index.html",
        r"D:\98_Project\Landing\public\index.html"
    ]

    for filepath in files:
        try:
            update_content_pages(filepath)
        except Exception as e:
            print(f"Error updating {filepath}: {e}")
