"""Keyword checks that run alongside the AI, so a model miss can't mark an allergen safe."""
import re

GROUPS = {
    'milk': ['milk', 'whey', 'casein', 'caseinate', 'lactose', 'butter', 'buttermilk', 'cream', 'cheese',
             'ghee', 'paneer', 'curd', 'yogurt', 'yoghurt'],
    'gluten': ['gluten', 'wheat', 'barley', 'rye', 'malt', 'semolina', 'maida', 'atta', 'spelt', 'durum'],
    'peanut': ['peanut', 'groundnut', 'arachis'],
    'tree nut': ['almond', 'cashew', 'walnut', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'nut'],
    'soy': ['soy', 'soya', 'soybean', 'soyabean', 'tofu'],
    'egg': ['egg', 'albumen', 'albumin', 'mayonnaise'],
    'fish': ['fish', 'anchovy', 'tuna', 'salmon', 'cod'],
    'shellfish': ['shellfish', 'shrimp', 'prawn', 'crab', 'lobster', 'oyster', 'mussel', 'clam'],
    'sesame': ['sesame', 'tahini', 'gingelly'],
    'mustard': ['mustard'],
}

ALIASES = {
    'dairy': ['milk'], 'lactose': ['milk'], 'wheat': ['gluten'], 'nuts': ['tree nut', 'peanut'],
    'nut': ['tree nut', 'peanut'], 'tree nuts': ['tree nut'], 'peanuts': ['peanut'], 'groundnut': ['peanut'],
    'groundnuts': ['peanut'], 'soya': ['soy'], 'eggs': ['egg'], 'seafood': ['fish', 'shellfish'],
}

# Phrases that contain a dairy keyword but are not dairy.
NOT_DAIRY = ['cocoa butter', 'peanut butter', 'shea butter', 'coconut milk', 'coconut cream',
             'soy milk', 'soya milk', 'almond milk', 'oat milk', 'cream of tartar']


def _split(value):
    return [t.strip() for t in re.split(r'[,;\n]+', (value or '').lower()) if t.strip()]


def _found(word, text):
    return re.search(rf'\b{re.escape(word)}(?:e?s)?\b', text) is not None


def _keywords(term):
    groups = ALIASES.get(term) or ([term] if term in GROUPS else [])
    if not groups:
        return [term[:-1] if term.endswith('s') and len(term) > 3 else term]
    return [word for group in groups for word in GROUPS[group]]


def find_matches(terms, text):
    """Return {user_term: matched_keyword} for each term present in the text."""
    text = re.sub(r'\b\w+[- ]free\b', ' ', text.lower())
    matches = {}
    for term in _split(terms):
        words = _keywords(term)
        cleaned = text
        if 'milk' in words:
            for phrase in NOT_DAIRY:
                # Keep the first word, so "peanut butter" still matches peanut.
                cleaned = cleaned.replace(phrase, phrase.split()[0])
        hit = next((w for w in words if _found(w, cleaned)), None)
        if hit:
            matches[term] = hit
    return matches


def apply_safety_rules(analysis, ocr_text, user_prefs):
    """Mutates the AI analysis: matches can only make the result stricter."""
    names = ' '.join(i['name'] for i in analysis['ingredients'])
    text = f'{ocr_text} {names}'

    allergies = find_matches(user_prefs.get('allergies'), text)
    for term, word in allergies.items():
        label = term if term == word else f'{term} ({word})'
        if label not in analysis['detected_allergens']:
            analysis['detected_allergens'].append(label)
        analysis['personalized_notes'].insert(0, f'Allergy warning: the label mentions "{word}" ({term}).')
    if allergies:
        analysis['health_score'] = min(analysis['health_score'], 30)
        analysis['verdict'] = 'avoid'

    avoided = find_matches(user_prefs.get('ingredients_to_avoid'), text)
    for term, word in avoided.items():
        analysis['personalized_notes'].insert(0, f'Contains "{word}", which is on your avoid list ({term}).')
    if avoided:
        analysis['health_score'] = min(analysis['health_score'], 50)
        if analysis['verdict'] == 'safe':
            analysis['verdict'] = 'warning'
    return analysis
