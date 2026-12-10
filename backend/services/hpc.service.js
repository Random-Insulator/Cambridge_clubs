const NEP_COMPETENCIES = [
  "Critical Thinking",
  "Creativity",
  "Collaboration",
  "Leadership",
  "Communication",
  "Digital Literacy",
  "Environmental Stewardship",
  "Civic & Social Responsibility"
];

function buildDeterministicHpcRemark({ studentName, clubName, attendanceRate, sewaHours, frameworkLabel = "SEWA", competencies = [] }) {
  const name = studentName || "The student";
  const club = clubName || "the club";
  const topSkills = competencies.length ? competencies.slice(0, 3).join(", ") : "collaboration and initiative";
  const attText = attendanceRate >= 85 ? "consistent participation" : "active engagement";
  return `${name} demonstrated ${attText} (${attendanceRate}% attendance, ${sewaHours} ${frameworkLabel} hrs) in ${club}, building ${topSkills}.`;
}

module.exports = { NEP_COMPETENCIES, buildDeterministicHpcRemark };
