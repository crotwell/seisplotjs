
# Earthscope Requires Authentication

On October 1, 2026, Earthscope
[announced](https://groups.google.com/a/earthscope.org/g/data-announcements/c/Qg_x-j-Lmpo)
that they would
> require user authentication for all data and product downloads beginning December 15, 2026".

On December 2, 2026 they
[modified](https://groups.google.com/a/earthscope.org/g/data-announcements/c/hkhVVHAnefU)
this to allow anonymous downloads, limited to 1Gb per day per IP address.

More information on their authentication system can be found at their
[user account](https://docs.earthscope.org/user-account/) page.

## How will this affect seisplotjs and any web sites built using it?

If you are not using Earthscope's web services, or only getting station information,
nothing will change. At this point they are only requiring authentication for
seismogram data. This includes via the FDSN DataSelect web service, as well
as other modules that make use of dataselect under the hood,
like FedCatalogQuery and SeismogramLoader.

For most web pages using seisplotjs, the 1Gb/day anonymous limit
is probably sufficient. However, there may be cases where this fails.
For example, in a classroom where all of the users use a common web proxy,
the 1Gb limit would be shared. This means that 25 students each downloading
about 40Mb would hit the limit.

If you are using seisplotjs to get seismograms from Earthscope's
FDSN DataSelect web service (which is the default), and your IP address
exceeds the 1Gb limit, requests will fail with an 429 http status code response
once this requirement is enabled on 15 Dec 2026.


## Is there a workaround?

There are a few options, but it is unclear which will both be
technically feasible now and be allowed and supported for the future.
Earthscope is actively exploring possible solutions. For low volume uses,
we are just hoping that the 1Gb/day anonymous quota is sufficient.

Seisplotjs allows setting an authorization token via the
`setAuthorizationToken()` function on FDSN web services. However, integrating
a token in this fashion has several drawbacks for public web sites. The first
is that the token is visible to anyone using the web site, for example via
the browser developer tools. The second is that using a single token for
an entire website means that the aggregate usage of all users of the site counts
towards the usages quota. While the quota is much larger for authenticated
downloads, 200Gb/hour and 1Tb/day, it is possible that a busy site will
exceed these limits.

A proxy server that can supply an authorization token may be another option,
but adds an extra network hop, raises latency and adds complication,
and could also hit the larger authenticated download quotas.
