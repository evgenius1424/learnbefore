update public.records
set data = data - array['partOfSpeech', 'gloss', 'meaning', 'example', 'core']
where kind = 'word'
  and data ?| array['partOfSpeech', 'gloss', 'meaning', 'example', 'core'];
