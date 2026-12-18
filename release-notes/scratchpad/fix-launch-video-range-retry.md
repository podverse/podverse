## First play of a video enclosure retries a byte-range failure

- Surfaces: mobile
- Change: On iPhone, the first load of a streaming video that fails because the host mishandled AVPlayer's byte-range probe is retried once before the red playback error. Try Again still appears if the reload also fails. Android is unchanged: ExoPlayer already continues when a Range request gets a full `200` response.
- Who notices: Listeners who play a video enclosure, including The Launch with video preferred, on iPhone.
- Operator steps: none
