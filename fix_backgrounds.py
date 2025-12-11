#!/usr/bin/env python3
"""
Script to fix background classes for different content sections
"""

import re

def fix_background_classes(filepath):
    """Update background classes based on section context"""

    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Define section patterns and their corresponding background classes
    replacements = [
        # Taekwondo sections
        (r'(id="wt-poomsae-type-selection-page".*?</section>)', 'taekwondo-teaser-bg'),
        (r'(id="wt-poomsae-selection-page".*?</section>)', 'taekwondo-teaser-bg'),
        (r'(id="black-belt-poomsae-content-page".*?</section>)', 'taekwondo-teaser-bg'),
        (r'(id="itf-pattern-selection-page".*?</section>)', 'taekwondo-teaser-bg'),
        (r'(id="itf-color-belt-pattern-content-page".*?</section>)', 'taekwondo-teaser-bg'),
        (r'(id="itf-black-belt-pattern-content-page".*?</section>)', 'taekwondo-teaser-bg'),

        # Yoga sections - keep as is
        (r'(id="yoga-style-selection-page".*?</section>)', 'yoga-teaser-bg'),
        (r'(id="burn-build-yoga-content-page".*?</section>)', 'yoga-teaser-bg'),
        (r'(id="hatha-yoga-content-page".*?</section>)', 'yoga-teaser-bg'),
        (r'(id="calm-restore-yoga-content-page".*?</section>)', 'yoga-teaser-bg'),

        # Tai Chi sections
        (r'(id="taichi-style-selection-page".*?</section>)', 'taichi-teaser-bg'),

        # Dance sections
        (r'(id="dance-style-selection-page".*?</section>)', 'dance-teaser-bg'),
        (r'(id="street-dance-content-page".*?</section>)', 'dance-teaser-bg'),
        (r'(id="social-dance-content-page".*?</section>)', 'dance-teaser-bg'),
        (r'(id="traditional-dance-content-page".*?</section>)', 'dance-teaser-bg'),
    ]

    for pattern, bg_class in replacements:
        # Find all sections matching the pattern
        sections = re.finditer(pattern, content, re.DOTALL)
        for section_match in sections:
            section_content = section_match.group(1)
            # Replace yoga-teaser-bg with the correct class in this section
            updated_section = section_content.replace('yoga-teaser-bg', bg_class)
            content = content.replace(section_content, updated_section)

    # Write back
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

    print(f"Updated background classes in {filepath}")

if __name__ == "__main__":
    files = [
        r"D:\98_Project\Landing\index.html",
        r"D:\98_Project\Landing\public\index.html"
    ]

    for filepath in files:
        try:
            fix_background_classes(filepath)
        except Exception as e:
            print(f"Error updating {filepath}: {e}")
