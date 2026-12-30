# frozen_string_literal: true

# kramdown strips the backslash from \( \) and \[ \], so rewrite them to $$ $$
# (kramdown's own math syntax) before rendering. Code is left untouched.
module MathDelimiters
  PATTERN = %r{
    (?<code>
      ^[ \t>]*(?<fence>`{3,}|~{3,}).*?^[ \t>]*\k<fence>[`~]*[ \t]*$
      | (?<tick>`+)(?:(?!\n[ \t]*\n).)+?\k<tick>
    )
    | (?<!\\)\\\((?<inline>(?:(?!\n[ \t]*\n).)+?)\\\)
    | (?<!\\)\\\[(?<display>(?:(?!\n[ \t]*\n).)+?)\\\]
  }mx

  def self.convert(text)
    text.gsub(PATTERN) do
      m = Regexp.last_match
      m[:code] || "$$#{m[:inline] || m[:display]}$$"
    end
  end
end

if defined?(Jekyll)
  Jekyll::Hooks.register %i[documents pages], :pre_render do |doc|
    doc.content = MathDelimiters.convert(doc.content) if doc.data['math']
  end
end
