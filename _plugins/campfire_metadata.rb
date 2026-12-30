# frozen_string_literal: true

# Give jekyll-seo-tag the same archive details as the visible page.
Jekyll::Hooks.register :site, :pre_render do |site|
  site.pages.each do |page|
    data = page.data
    next unless data["layout"] == "blog" && page.pager

    number = page.pager.page
    topic = data.dig("autopage", "display_name")
    next if !topic && number == 1

    story = page.pager.posts.first
    if topic
      data["noindex"] = true
      data["sitemap"] = false
      tagged = !data.dig("pagination", "tag").to_s.empty?
      heading = tagged ? "Stories tagged #{topic}" : topic
      data["archive_heading"] = heading
      data["title"] = "#{heading} - The Campfire"
      data["title"] += " - Page #{number}" if number > 1
      data["image"] ||= story&.data&.dig("image")
      subject = tagged ? "stories tagged #{topic}" : "the #{topic} archive"
    else
      subject = "The Campfire"
    end

    position = number > 1 ? " (page #{number})" : ""
    description = "Browse #{subject} at Bundoora Scout Group#{position}."
    if story
      title = story.data["title"].to_s.strip
      description += " Read #{title}"
      description += "." unless title.end_with?(".", "!", "?")
    end
    data["description"] = description
  end
end
